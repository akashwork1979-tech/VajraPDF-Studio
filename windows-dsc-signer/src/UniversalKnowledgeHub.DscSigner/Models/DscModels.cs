using System.Security.Cryptography.X509Certificates;

namespace UniversalKnowledgeHub.DscSigner.Models;

public enum TokenProviderType
{
    WindowsCngCapi,
    Pkcs11Middleware
}

public enum TokenCompatibilityStatus
{
    SupportedVerified,
    DriverMissing,
    UnsupportedOrUnverified,
    Error
}

public sealed class DscTokenInfo
{
    public string TokenId { get; init; } = string.Empty;
    public string DisplayName { get; init; } = string.Empty;
    public string Manufacturer { get; init; } = string.Empty;
    public string SerialNumber { get; init; } = string.Empty;
    public string ReaderOrSlotName { get; init; } = string.Empty;
    public TokenProviderType ProviderType { get; init; }
    public string MiddlewareLibraryPath { get; init; } = string.Empty;
    public TokenCompatibilityStatus CompatibilityStatus { get; init; }
    public string DiagnosticMessage { get; init; } = string.Empty;
    public bool IsPinLocked { get; init; }
    public bool IsPinFinalTry { get; init; }
    public bool IsPinCountLow { get; init; }
    public ulong SlotId { get; init; }
}

public sealed class DscCertificateInfo
{
    public string Thumbprint { get; init; } = string.Empty;
    public string HolderName { get; init; } = string.Empty;
    public string IssuerName { get; init; } = string.Empty;
    public string SerialNumber { get; init; } = string.Empty;
    public DateTime ValidFromUtc { get; init; }
    public DateTime ExpiryDateUtc { get; init; }
    public string CertificateType { get; init; } = string.Empty;
    public List<string> CertificateChain { get; init; } = new();
    public string CertificateStatus { get; init; } = string.Empty;
    public bool IsValidForSigning { get; init; }
    public bool IsHardwareBacked { get; init; }
    public TokenProviderType ProviderType { get; init; }
    public string TokenLabel { get; init; } = string.Empty;
    public string MiddlewareLibraryPath { get; init; } = string.Empty;
    public ulong Pkcs11SlotId { get; init; }
    public byte[]? Pkcs11ObjectId { get; init; }
    public byte[] RawCertificateBytes { get; init; } = Array.Empty<byte>();
    public X509Certificate2? WindowsCertificate { get; init; }

    public string ValidityPeriodDisplay =>
        $"{ValidFromUtc.ToLocalTime():dd MMM yyyy} – {ExpiryDateUtc.ToLocalTime():dd MMM yyyy}";

    public string ExpiryDateDisplay =>
        ExpiryDateUtc.ToLocalTime().ToString("dd MMM yyyy HH:mm");
}

public sealed class PdfSignRequest
{
    public required string InputPdfPath { get; init; }
    public required string OutputPdfPath { get; init; }
    public required DscCertificateInfo Certificate { get; init; }
    public required int PageNumber { get; init; }
    public required float BoxX { get; init; }
    public required float BoxY { get; init; }
    public required float BoxWidth { get; init; }
    public required float BoxHeight { get; init; }
    public required string SignerDisplayName { get; init; }
    public required string Reason { get; init; }
    public required string Location { get; init; }
    public string? TimestampAuthorityUrl { get; init; }
    public bool EmbedOcspAndCrl { get; init; } = true;
    public bool CertifyDocument { get; init; } = false;
}

public sealed class PdfSignatureVerificationEntry
{
    public string FieldName { get; init; } = string.Empty;
    public bool IsSignatureValid { get; init; }
    public string SignerName { get; init; } = string.Empty;
    public string CertificateIssuer { get; init; } = string.Empty;
    public string CertificateSerial { get; init; } = string.Empty;
    public DateTime? SigningTimeUtc { get; init; }
    public string CertificateValidityStatus { get; init; } = string.Empty;
    public bool CoversWholeDocument { get; init; }
    public string DocumentModificationStatus { get; init; } = string.Empty;
    public string TimestampStatus { get; init; } = string.Empty;
    public string RevocationStatus { get; init; } = string.Empty;
    public string DigestAlgorithm { get; init; } = string.Empty;
    public string Reason { get; init; } = string.Empty;
    public string Location { get; init; } = string.Empty;
    public List<string> ChainDetails { get; init; } = new();
    public List<string> Warnings { get; init; } = new();

    public string SigningTimeDisplay =>
        SigningTimeUtc?.ToLocalTime().ToString("dd MMM yyyy HH:mm:ss zzz") ?? "Not Embedded";
}

public sealed class PdfVerificationReport
{
    public string PdfPath { get; init; } = string.Empty;
    public int TotalSignatures { get; init; }
    public bool AllSignaturesValid { get; init; }
    public string Summary { get; init; } = string.Empty;
    public List<PdfSignatureVerificationEntry> Entries { get; init; } = new();
}

public sealed class LocalTransferSessionInfo
{
    public string TransferUrl { get; init; } = string.Empty;
    public string FileName { get; init; } = string.Empty;
    public long FileSizeBytes { get; init; }
    public string PairingCode { get; init; } = string.Empty;
    public DateTime ExpiresAtUtc { get; init; }
}
