using System.Management;
using System.Runtime.InteropServices;

namespace UniversalKnowledgeHub.DscSigner.Services;

/// <summary>
/// Monitors Windows 10/11 USB &amp; Smart Card reader hardware events in real time using
/// Windows PC/SC (winscard.dll) and WMI Win32_DeviceChangeEvent.
/// </summary>
public sealed class UsbTokenWatcherService : IDisposable
{
    private ManagementEventWatcher? _arrivalWatcher;
    private ManagementEventWatcher? _removalWatcher;
    private bool _disposed;

    public event EventHandler<string>? TokenHardwareChanged;

    public void StartWatching()
    {
        try
        {
            // EventType 2 = Device Arrival, EventType 3 = Device Removal
            var arrivalQuery = new WqlEventQuery("SELECT * FROM Win32_DeviceChangeEvent WHERE EventType = 2");
            _arrivalWatcher = new ManagementEventWatcher(arrivalQuery);
            _arrivalWatcher.EventArrived += (_, _) =>
                TokenHardwareChanged?.Invoke(this, "USB device connected — scanning DSC token readers...");
            _arrivalWatcher.Start();

            var removalQuery = new WqlEventQuery("SELECT * FROM Win32_DeviceChangeEvent WHERE EventType = 3");
            _removalWatcher = new ManagementEventWatcher(removalQuery);
            _removalWatcher.EventArrived += (_, _) =>
                TokenHardwareChanged?.Invoke(this, "USB device removed — updating DSC certificate list...");
            _removalWatcher.Start();
        }
        catch (Exception ex)
        {
            TokenHardwareChanged?.Invoke(
                this,
                $"WMI USB watcher unavailable ({ex.Message}). Use 'Refresh USB Tokens' to scan manually.");
        }
    }

    /// <summary>
    /// Queries Windows PC/SC Smart Card Resource Manager (winscard.dll) for active USB smart-card/DSC readers.
    /// </summary>
    public IReadOnlyList<string> GetConnectedSmartCardReaders()
    {
        var readers = new List<string>();
        IntPtr context = IntPtr.Zero;

        try
        {
            int ret = SCardEstablishContext(SCARD_SCOPE_USER, IntPtr.Zero, IntPtr.Zero, out context);
            if (ret != 0)
            {
                return readers;
            }

            uint bufferLength = 0;
            ret = SCardListReaders(context, null, null, ref bufferLength);
            if (ret != 0 || bufferLength == 0)
            {
                return readers;
            }

            char[] buffer = new char[bufferLength];
            ret = SCardListReaders(context, null, buffer, ref bufferLength);
            if (ret == 0)
            {
                string multiString = new string(buffer);
                foreach (string name in multiString.Split('\0', StringSplitOptions.RemoveEmptyEntries))
                {
                    if (!string.IsNullOrWhiteSpace(name))
                    {
                        readers.Add(name.Trim());
                    }
                }
            }
        }
        finally
        {
            if (context != IntPtr.Zero)
            {
                SCardReleaseContext(context);
            }
        }

        return readers;
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;

        try { _arrivalWatcher?.Stop(); } catch { /* ignore shutdown errors */ }
        try { _removalWatcher?.Stop(); } catch { /* ignore shutdown errors */ }
        _arrivalWatcher?.Dispose();
        _removalWatcher?.Dispose();
    }

    private const uint SCARD_SCOPE_USER = 0;

    [DllImport("winscard.dll", CharSet = CharSet.Unicode)]
    private static extern int SCardEstablishContext(
        uint dwScope,
        IntPtr pvReserved1,
        IntPtr pvReserved2,
        out IntPtr phContext);

    [DllImport("winscard.dll", CharSet = CharSet.Unicode)]
    private static extern int SCardListReaders(
        IntPtr hContext,
        string? mszGroups,
        [Out] char[]? mszReaders,
        ref uint pcchReaders);

    [DllImport("winscard.dll")]
    private static extern int SCardReleaseContext(IntPtr hContext);
}
