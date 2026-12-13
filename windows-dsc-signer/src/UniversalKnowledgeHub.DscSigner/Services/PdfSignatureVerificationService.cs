using System.IO;
using System.Security.Cryptography.X509Certificates;
using iText.Kernel.Pdf;
using iText.Signatures;
using UniversalKnowledgeHub.DscSigner.Models;

namespace UniversalKnowledgeHub.DscSigner.Services;

/// <summary>
/// Performs real cryptographic verification of signed PDFs using iText 7 + Windows X509Chain:
/// - Signature CMS integrity &amp; authenticity
/// - Whole-document coverage / post-signing modification detection
/// - Trusted Certificate Chain validation
/// - RFC 3161 Timestamp imprint verification
/// - Online/Offline OCSP &amp; CRL revocation checking
/// </summary>
public sealed class PdfSignatureVerificationService
{
    public PdfVerificationReport VerifyPdfSignatures(string pdfPath)
    {
        if (!File.Exists(pdfPath))
            throw new FileNotFoundException("PDF file not found for verification.", pdfPath);

        var entries = new List<PdfSignatureVerificationEntry>();

        using var reader = new PdfReader(pdfPath);
        using var pdfDoc = new PdfDocument(reader);
        var signUtil = new SignatureUtil(pdfDoc);
        IList<string> signatureNames = signUtil.GetSignatureNames();

        if (signatureNames.Count == 0)
        {
            return new PdfVerificationReport
            {
                PdfPath = pdfPath,
                TotalSignatures = 0,
                AllSignaturesValid = false,
                Summary = "This PDF does not contain any digital signatures.",
                Entries = entries
            };
        }

        foreach (string name in signatureNames)
        {
            var warnings = new List<string>();
            PdfPKCS7 pkcs7 = signUtil.ReadSignatureData(name);

            bool cryptoIntact = pkcs7.VerifySignatureIntegrityAndAuthenticity();
            bool coversWholeDoc = signUtil.SignatureCoversWholeDocument(name);
            int revision = signUtil.GetRevision(name);
            int totalRevisions = signUtil.GetTotalRevisions();

            string modificationStatus = coversWholeDoc
                ? "Unmodified since signing (covers entire document)"
                : revision < totalRevisions
                    ? $"Signed in revision {revision} of {totalRevisions} — subsequent incremental update/signature added"
                    : "WARNING: Document modified after signing!";

            // Inspect RFC 3161 Timestamp Authority token if embedded
            string timestampStatus;
            DateTime? signingTimeUtc = pkcs7.GetSignDate().ToUniversalTime();
            if (pkcs7.GetTimeStampToken() is not null)
            {
                bool tsValid = pkcs7.VerifyTimestampImprint();
                DateTime tsDate = pkcs7.GetTimeStampDate().ToUniversalTime();
                signingTimeUtc = tsDate;
                timestampStatus = tsValid
                    ? $"Valid RFC 3161 Timestamp ({tsDate.ToLocalTime():dd MMM yyyy HH:mm:ss zzz})"
                    : "INVALID RFC 3161 Timestamp imprint!";
                if (!tsValid) warnings.Add("Embedded RFC 3161 timestamp failed cryptographic verification.");
            }
            else
            {
                timestampStatus = "No RFC 3161 Timestamp embedded (uses signer clock)";
            }

            // Validate signing certificate chain & revocation against Windows Trusted Root CA store
            byte[] leafBytes = pkcs7.GetSigningCertificate().GetEncoded();
            using var leafCert = new X509Certificate2(leafBytes);

            string signerName = leafCert.GetNameInfo(X509NameType.SimpleName, false) ?? leafCert.Subject;
            string issuerName = leafCert.GetNameInfo(X509NameType.SimpleName, true) ?? leafCert.Issuer;

            using var chain = new X509Chain();
            chain.ChainPolicy.RevocationMode = X509RevocationMode.Online;
            chain.ChainPolicy.RevocationFlag = X509RevocationFlag.ExcludeRoot;
            chain.ChainPolicy.VerificationTime = signingTimeUtc ?? DateTime.UtcNow;
            chain.ChainPolicy.UrlRetrievalTimeout = TimeSpan.FromSeconds(6);

            // Feed embedded intermediate certs from PDF into ExtraStore
            foreach (var extra in pkcs7.GetSignCertificateChain())
            {
                chain.ChainPolicy.ExtraStore.Add(new X509Certificate2(extra.GetEncoded()));
            }

            bool chainTrusted = chain.Build(leafCert);
            var chainDetails = chain.ChainElements
                .Cast<X509ChainElement>()
                .Select(e => $"{e.Certificate.GetNameInfo(X509NameType.SimpleName, false)} (Issuer: {e.Certificate.GetNameInfo(X509NameType.SimpleName, true)})")
                .ToList();

            bool isRevoked = chain.ChainStatus.Any(s => s.Status == X509ChainStatusFlags.Revoked);
            bool revocationUnknown = chain.ChainStatus.Any(s =>
                s.Status is X509ChainStatusFlags.RevocationStatusUnknown or X509ChainStatusFlags.OfflineRevocation);
            bool isExpired = chain.ChainStatus.Any(s => s.Status == X509ChainStatusFlags.NotTimeValid);

            string revocationStatus = isRevoked
                ? "REVOKED — Certificate has been revoked by CA!"
                : revocationUnknown
                    ? "Revocation status unavailable (offline or OCSP/CRL unreachable)"
                    : "Good (Not Revoked — OCSP/CRL checked)";

            string certValidityStatus = isRevoked
                ? "Invalid (Revoked)"
                : isExpired
                    ? $"Expired ({leafCert.NotAfter.ToLocalTime():dd MMM yyyy})"
                    : chainTrusted
                        ? $"Valid & Trusted until {leafCert.NotAfter.ToLocalTime():dd MMM yyyy}"
                        : "Untrusted Root / CA Chain Warning";

            if (!cryptoIntact)
                warnings.Add("Cryptographic hash/signature mismatch — PDF bytes were altered after signing.");
            if (isRevoked)
                warnings.Add("Signing certificate was revoked by its Certificate Authority.");
            if (!chainTrusted && !revocationUnknown)
                warnings.Add("Certificate chain did not validate against Windows Trusted Root CA store.");

            bool overallValid = cryptoIntact && !isRevoked && !isExpired && (chainTrusted || revocationUnknown);

            entries.Add(new PdfSignatureVerificationEntry
            {
                FieldName = name,
                IsSignatureValid = overallValid,
                SignerName = signerName,
                CertificateIssuer = issuerName,
                CertificateSerial = leafCert.SerialNumber ?? string.Empty,
                SigningTimeUtc = signingTimeUtc,
                CertificateValidityStatus = certValidityStatus,
                CoversWholeDocument = coversWholeDoc,
                DocumentModificationStatus = modificationStatus,
                TimestampStatus = timestampStatus,
                RevocationStatus = revocationStatus,
                DigestAlgorithm = pkcs7.GetDigestAlgorithmName() ?? "SHA-256",
                Reason = pkcs7.GetReason() ?? string.Empty,
                Location = pkcs7.GetLocation() ?? string.Empty,
                ChainDetails = chainDetails,
                Warnings = warnings
            });
        }

        bool allValid = entries.Count > 0 && entries.All(e => e.IsSignatureValid);
        string summary = allValid
            ? $"All {entries.Count} cryptographic digital signature(s) verified valid."
            : $"Verification alert: {entries.Count(e => !e.IsSignatureValid)} of {entries.Count} signature(s) invalid or untrusted.";

        return new PdfVerificationReport
        {
            PdfPath = pdfPath,
            TotalSignatures = entries.Count,
            AllSignaturesValid = allValid,
            Summary = summary,
            Entries = entries
        };
    }
}
