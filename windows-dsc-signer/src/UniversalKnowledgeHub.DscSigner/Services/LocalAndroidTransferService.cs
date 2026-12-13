using System.IO;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using QRCoder;
using UniversalKnowledgeHub.DscSigner.Models;

namespace UniversalKnowledgeHub.DscSigner.Services;

/// <summary>
/// Provides an opt-in, zero-cloud Local Area Network (Wi-Fi) transfer bridge between the
/// Windows DSC Signer desktop app and the Android Universal Knowledge Hub PDF app.
/// - Starts ONLY when explicitly activated by the user for a single chosen Signed PDF.
/// - Requires a cryptographically random 32-byte one-time token (embedded in QR code).
/// - Validates token in constant time and auto-expires after 10 minutes.
/// - Never uploads PDF or certificate data to any external server.
/// </summary>
public sealed class LocalAndroidTransferService : IDisposable
{
    private HttpListener? _listener;
    private CancellationTokenSource? _cts;
    private string? _sharedPdfPath;
    private byte[]? _sessionTokenBytes;
    private DateTime _expiresAtUtc;
    private bool _disposed;

    public bool IsRunning => _listener?.IsListening == true;

    public LocalTransferSessionInfo StartLocalTransferSession(string signedPdfPath, int port = 49321)
    {
        StopSession();

        if (string.IsNullOrWhiteSpace(signedPdfPath) || !File.Exists(signedPdfPath))
            throw new FileNotFoundException("Signed PDF file not found for local transfer.", signedPdfPath);

        string fullPath = Path.GetFullPath(signedPdfPath);
        if (!fullPath.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Only .pdf files can be shared over the Local Transfer Bridge.");

        string localIp = GetPrimaryPrivateIpv4Address()
            ?? throw new InvalidOperationException("No active local Wi-Fi/Ethernet IPv4 address found. Use USB cable transfer instead.");

        byte[] rawToken = RandomNumberGenerator.GetBytes(24);
        string pairingToken = Convert.ToHexString(rawToken).ToLowerInvariant();
        _sessionTokenBytes = Encoding.UTF8.GetBytes(pairingToken);
        _sharedPdfPath = fullPath;
        _expiresAtUtc = DateTime.UtcNow.AddMinutes(10);

        _listener = new HttpListener();
        _listener.Prefixes.Add($"http://{localIp}:{port}/ukh-transfer/");
        _listener.Start();

        _cts = new CancellationTokenSource();
        _ = Task.Run(() => ServeLoopAsync(_cts.Token));

        string transferUrl = $"http://{localIp}:{port}/ukh-transfer/download?token={pairingToken}";
        var fileInfo = new FileInfo(fullPath);

        return new LocalTransferSessionInfo
        {
            TransferUrl = transferUrl,
            FileName = fileInfo.Name,
            FileSizeBytes = fileInfo.Length,
            PairingCode = pairingToken[..8].ToUpperInvariant(),
            ExpiresAtUtc = _expiresAtUtc
        };
    }

    public byte[] GenerateQrCodePng(string transferUrl)
    {
        using var qrGen = new QRCodeGenerator();
        using QRCodeData qrData = qrGen.CreateQrCode(transferUrl, QRCodeGenerator.ECCLevel.M);
        using var pngQr = new PngByteQRCode(qrData);
        return pngQr.GetGraphic(8);
    }

    public void StopSession()
    {
        try { _cts?.Cancel(); } catch { /* ignore */ }
        try { _listener?.Stop(); } catch { /* ignore */ }
        try { _listener?.Close(); } catch { /* ignore */ }
        _listener = null;
        _cts?.Dispose();
        _cts = null;

        if (_sessionTokenBytes is not null)
        {
            CryptographicOperations.ZeroMemory(_sessionTokenBytes);
            _sessionTokenBytes = null;
        }
        _sharedPdfPath = null;
    }

    private async Task ServeLoopAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested && _listener is { IsListening: true })
        {
            HttpListenerContext ctx;
            try
            {
                ctx = await _listener.GetContextAsync().ConfigureAwait(false);
            }
            catch
            {
                break;
            }

            try
            {
                await HandleRequestAsync(ctx).ConfigureAwait(false);
            }
            catch
            {
                try { ctx.Response.StatusCode = 500; ctx.Response.Close(); } catch { /* ignore */ }
            }
        }
    }

    private async Task HandleRequestAsync(HttpListenerContext ctx)
    {
        var req = ctx.Request;
        var res = ctx.Response;

        if (DateTime.UtcNow > _expiresAtUtc || _sessionTokenBytes is null || string.IsNullOrEmpty(_sharedPdfPath))
        {
            res.StatusCode = 410;
            res.Close();
            StopSession();
            return;
        }

        if (!string.Equals(req.HttpMethod, "GET", StringComparison.OrdinalIgnoreCase) ||
            req.Url?.AbsolutePath != "/ukh-transfer/download")
        {
            res.StatusCode = 404;
            res.Close();
            return;
        }

        string suppliedToken = req.QueryString["token"] ?? string.Empty;
        byte[] suppliedBytes = Encoding.UTF8.GetBytes(suppliedToken);
        bool validToken = suppliedBytes.Length == _sessionTokenBytes.Length &&
                          CryptographicOperations.FixedTimeEquals(suppliedBytes, _sessionTokenBytes);

        if (!validToken)
        {
            res.StatusCode = 403;
            res.Close();
            return;
        }

        string safeFileName = Path.GetFileName(_sharedPdfPath).Replace("\"", "");
        res.ContentType = "application/pdf";
        res.AddHeader("Content-Disposition", $"attachment; filename=\"{safeFileName}\"");
        res.AddHeader("Cache-Control", "no-store");

        await using var fs = new FileStream(_sharedPdfPath, FileMode.Open, FileAccess.Read, FileShare.Read);
        res.ContentLength64 = fs.Length;
        await fs.CopyToAsync(res.OutputStream).ConfigureAwait(false);
        res.OutputStream.Close();
    }

    private static string? GetPrimaryPrivateIpv4Address()
    {
        foreach (NetworkInterface ni in NetworkInterface.GetAllNetworkInterfaces())
        {
            if (ni.OperationalStatus != OperationalStatus.Up) continue;
            if (ni.NetworkInterfaceType is NetworkInterfaceType.Loopback or NetworkInterfaceType.Tunnel) continue;

            foreach (UnicastIPAddressInformation ip in ni.GetIPProperties().UnicastAddresses)
            {
                if (ip.Address.AddressFamily != AddressFamily.InterNetwork) continue;
                byte[] bytes = ip.Address.GetAddressBytes();
                bool isPrivateLan =
                    bytes[0] == 10 ||
                    (bytes[0] == 172 && bytes[1] >= 16 && bytes[1] <= 31) ||
                    (bytes[0] == 192 && bytes[1] == 168);

                if (isPrivateLan)
                {
                    return ip.Address.ToString();
                }
            }
        }
        return null;
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        StopSession();
    }
}
