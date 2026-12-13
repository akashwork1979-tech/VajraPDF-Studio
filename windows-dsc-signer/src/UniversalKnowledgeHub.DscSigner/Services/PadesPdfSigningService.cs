using System.IO;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using iText.Bouncycastle.X509;
using iText.Commons.Bouncycastle.Cert;
using iText.Kernel.Geom;
using iText.Kernel.Pdf;
using iText.Signatures;
using Org.BouncyCastle.X509;
using UniversalKnowledgeHub.DscSigner.Models;

namespace UniversalKnowledgeHub.DscSigner.Services;

/// <summary>
/// Applies real cryptographic PAdES/CMS digital signatures (SHA-256) to PDF documents using
/// Windows CAPI/CNG or PKCS#11 USB DSC hardware tokens.
/// - Preserves original PDF untouched (always writes to a separate OutputPdfPath).
/// - Uses incremental append mode so multiple sequential signatures remain valid.
/// - Supports optional RFC 3161 Timestamp Authority (TSA) and OCSP/CRL embedding for Adobe Acrobat LTV.
/// </summary>
public sealed class PadesPdfSigningService
{
    private readonly CapiCngCertificateService _capiService;
    private readonly Pkcs11TokenService _pkcs11Service;

    public PadesPdfSigningService(
        CapiCngCertificateService capiService,
        Pkcs11TokenService pkcs11Service)
    {
        _capiService = capiService;
        _pkcs11Service = pkcs11Service;
    }

    public void SignPdfWithUsbToken(PdfSignRequest request, char[] pinChars)
    {
        if (!File.Exists(request.InputPdfPath))
            throw new FileNotFoundException("Source PDF file not found.", request.InputPdfPath);

        string fullIn = System.IO.Path.GetFullPath(request.InputPdfPath);
        string fullOut = System.IO.Path.GetFullPath(request.OutputPdfPath);
        if (string.Equals(fullIn, fullOut, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                "Output Signed PDF path must differ from the Original PDF path so the original file stays intact.");
        }

        // Build complete X.509 certificate chain for CMS embedding
        IX509Certificate[] bcChain = BuildBouncyCastleCertificateChain(request.Certificate);

        // Configure append mode so multiple signatures on the same PDF never break prior signatures
        var stampingProperties = new StampingProperties().UseAppendMode();

        using var reader = new PdfReader(fullIn);
        using var outputStream = new FileStream(fullOut, FileMode.Create, FileAccess.Write, FileShare.None);

        var signer = new PdfSigner(reader, outputStream, stampingProperties);

        // Unique signature field name supporting multiple signatures
        string fieldName = $"UKH_DSC_Sig_{DateTime.UtcNow:yyyyMMdd_HHmmss}";
        signer.SetFieldName(fieldName);

        if (request.CertifyDocument)
        {
            signer.SetCertificationLevel(PdfSigner.CERTIFIED_NO_CHANGES_ALLOWED);
        }

        var appearance = signer.GetSignatureAppearance();
        appearance
            .SetReason(string.IsNullOrWhiteSpace(request.Reason) ? "Digitally Signed via USB DSC Token" : request.Reason)
            .SetLocation(string.IsNullOrWhiteSpace(request.Location) ? "India" : request.Location)
            .SetPageNumber(Math.Max(1, request.PageNumber))
            .SetPageRect(new Rectangle(request.BoxX, request.BoxY, request.BoxWidth, request.BoxHeight))
            .SetLayer2Text(
                $"Digitally signed by {request.SignerDisplayName}\n" +
                $"Date: {DateTime.Now:dd MMM yyyy HH:mm:ss zzz}\n" +
                $"Reason: {request.Reason}\n" +
                $"Token: {request.Certificate.TokenLabel}")
            .SetLayer2FontSize(8.5f);

        IExternalDigest externalDigest = new BouncyCastleDigest();
        IExternalSignature externalSignature = new HardwareTokenExternalSignature(
            request.Certificate,
            pinChars,
            _capiService,
            _pkcs11Service);

        ITSAClient? tsaClient = null;
        if (!string.IsNullOrWhiteSpace(request.TimestampAuthorityUrl))
        {
            if (!Uri.TryCreate(request.TimestampAuthorityUrl.Trim(), UriKind.Absolute, out Uri? tsaUri) ||
                (tsaUri.Scheme != Uri.UriSchemeHttps && tsaUri.Scheme != Uri.UriSchemeHttp))
            {
                throw new ArgumentException("Timestamp Authority URL must be a valid HTTP/HTTPS endpoint.");
            }
            tsaClient = new TSAClientBouncyCastle(tsaUri.ToString());
        }

        IOcspClient? ocspClient = request.EmbedOcspAndCrl ? new OcspClientBouncyCastle(null) : null;
        ICollection<ICrlClient>? crlClients = request.EmbedOcspAndCrl
            ? new List<ICrlClient> { new CrlClientOnline(bcChain) }
            : null;

        // PAdES-compatible CMS/CAdES detached cryptographic signature (SHA-256)
        signer.SignDetached(
            externalDigest,
            externalSignature,
            bcChain,
            crlClients,
            ocspClient,
            tsaClient,
            estimatedSize: 16384,
            subfilter: PdfSigner.CryptoStandard.CADES);
    }

    private static IX509Certificate[] BuildBouncyCastleCertificateChain(DscCertificateInfo certInfo)
    {
        var parser = new X509CertificateParser();
        var chainList = new List<IX509Certificate>();

        using var leafX509 = new X509Certificate2(certInfo.RawCertificateBytes);
        using var winChain = new X509Chain();
        winChain.ChainPolicy.RevocationMode = X509RevocationMode.NoCheck;
        winChain.Build(leafX509);

        if (winChain.ChainElements.Count > 0)
        {
            foreach (X509ChainElement element in winChain.ChainElements)
            {
                Org.BouncyCastle.X509.X509Certificate bcCert = parser.ReadCertificate(element.Certificate.RawData);
                chainList.Add(new X509CertificateBC(bcCert));
            }
        }
        else
        {
            Org.BouncyCastle.X509.X509Certificate bcLeaf = parser.ReadCertificate(certInfo.RawCertificateBytes);
            chainList.Add(new X509CertificateBC(bcLeaf));
        }

        return chainList.ToArray();
    }

    private sealed class HardwareTokenExternalSignature : IExternalSignature
    {
        private readonly DscCertificateInfo _cert;
        private readonly char[] _pinChars;
        private readonly CapiCngCertificateService _capiService;
        private readonly Pkcs11TokenService _pkcs11Service;

        public HardwareTokenExternalSignature(
            DscCertificateInfo cert,
            char[] pinChars,
            CapiCngCertificateService capiService,
            Pkcs11TokenService pkcs11Service)
        {
            _cert = cert;
            _pinChars = pinChars;
            _capiService = capiService;
            _pkcs11Service = pkcs11Service;
        }

        public string GetDigestAlgorithmName() => DigestAlgorithms.SHA256;

        public string GetSignatureAlgorithmName() => "RSA";

        public ISignatureMechanismParams? GetSignatureMechanismParameters() => null;

        public byte[] Sign(byte[] message)
        {
            if (_cert.ProviderType == TokenProviderType.Pkcs11Middleware)
            {
                return _pkcs11Service.SignDataInsideToken(_cert, message, _pinChars);
            }

            if (_cert.WindowsCertificate is null)
            {
                throw new InvalidOperationException("Windows CAPI/CNG certificate handle is not available.");
            }

            return _capiService.SignDataWithHardwareKey(
                _cert.WindowsCertificate,
                message,
                HashAlgorithmName.SHA256,
                _pinChars);
        }
    }
}
