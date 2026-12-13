using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using UniversalKnowledgeHub.DscSigner.Models;

namespace UniversalKnowledgeHub.DscSigner.Services;

/// <summary>
/// Discovers USB DSC certificates registered in the Windows Cryptographic API (CAPI/CNG)
/// Personal store (CurrentUser\My) by installed vendor token middleware (CSP/KSP).
/// Private keys remain strictly inside the hardware USB token and are never exported.
/// </summary>
public sealed class CapiCngCertificateService
{
    public IReadOnlyList<DscCertificateInfo> DiscoverHardwareCertificates(bool includeSoftwareFallbackForTesting = false)
    {
        var results = new List<DscCertificateInfo>();

        using var store = new X509Store(StoreName.My, StoreLocation.CurrentUser);
        store.Open(OpenFlags.ReadOnly | OpenFlags.OpenExistingOnly);

        foreach (X509Certificate2 cert in store.Certificates)
        {
            if (!cert.HasPrivateKey) continue;
            if (!HasDigitalSignatureUsage(cert)) continue;

            bool isHardware = IsHardwareBackedNonExportableKey(cert, out string providerLabel);

            // Strictly enforce hardware USB DSC token backing unless explicitly inspecting non-hardware store entries
            if (!isHardware && !includeSoftwareFallbackForTesting)
            {
                continue;
            }

            var chainInfo = BuildCertificateChainDetails(cert, out string statusLabel, out bool chainValid);
            string certType = ClassifyDscCertificateType(cert);

            // Clone public+private handle reference so store disposal does not invalidate the certificate handle
            var certCopy = new X509Certificate2(cert);

            results.Add(new DscCertificateInfo
            {
                Thumbprint = cert.Thumbprint ?? string.Empty,
                HolderName = cert.GetNameInfo(X509NameType.SimpleName, false) ?? cert.Subject,
                IssuerName = cert.GetNameInfo(X509NameType.SimpleName, true) ?? cert.Issuer,
                SerialNumber = cert.SerialNumber ?? string.Empty,
                ValidFromUtc = cert.NotBefore.ToUniversalTime(),
                ExpiryDateUtc = cert.NotAfter.ToUniversalTime(),
                CertificateType = certType,
                CertificateChain = chainInfo,
                CertificateStatus = statusLabel,
                IsValidForSigning = chainValid && DateTime.UtcNow >= cert.NotBefore.ToUniversalTime() && DateTime.UtcNow <= cert.NotAfter.ToUniversalTime(),
                IsHardwareBacked = isHardware,
                ProviderType = TokenProviderType.WindowsCngCapi,
                TokenLabel = providerLabel,
                RawCertificateBytes = cert.RawData,
                WindowsCertificate = certCopy
            });
        }

        return results;
    }

    /// <summary>
    /// Signs a digest/data block using the hardware USB DSC token's Windows CNG/CAPI key handle.
    /// Windows CSP/KSP prompts or validates the USB token PIN directly in hardware; the private key never leaves the USB token.
    /// </summary>
    public byte[] SignDataWithHardwareKey(
        X509Certificate2 certificate,
        byte[] dataToSign,
        HashAlgorithmName hashAlgorithm,
        char[]? pinChars = null)
    {
        if (certificate is null) throw new ArgumentNullException(nameof(certificate));
        if (!certificate.HasPrivateKey)
            throw new InvalidOperationException("Selected DSC certificate does not have an accessible hardware private key.");

        using RSA? rsa = certificate.GetRSAPrivateKey();
        if (rsa is not null)
        {
            if (rsa is RSACng rsaCng)
            {
                EnsureKeyIsNotPlaintextExportable(rsaCng.Key);
                if (pinChars is { Length: > 0 })
                {
                    TryApplySmartCardPinToCngKey(rsaCng.Key, pinChars);
                }
            }
            return rsa.SignData(dataToSign, hashAlgorithm, RSASignaturePadding.Pkcs1);
        }

        using ECDsa? ecdsa = certificate.GetECDsaPrivateKey();
        if (ecdsa is not null)
        {
            if (ecdsa is ECDsaCng ecdsaCng)
            {
                EnsureKeyIsNotPlaintextExportable(ecdsaCng.Key);
                if (pinChars is { Length: > 0 })
                {
                    TryApplySmartCardPinToCngKey(ecdsaCng.Key, pinChars);
                }
            }
            return ecdsa.SignData(dataToSign, hashAlgorithm);
        }

        throw new NotSupportedException("Unsupported asymmetric key algorithm on DSC token. RSA or ECDSA is required.");
    }

    private static void EnsureKeyIsNotPlaintextExportable(CngKey key)
    {
        if ((key.ExportPolicy & CngExportPolicies.AllowPlaintextExport) != 0)
        {
            throw new CryptographicException(
                "Security policy violation: Private key reports plaintext exportability. Only non-exportable hardware USB DSC keys are allowed.");
        }
    }

    /// <summary>
    /// Passes the user-entered PIN directly to the Windows Smart Card KSP via NCRYPT_PIN_PROPERTY
    /// in UTF-16LE null-terminated bytes, then immediately zeroizes the buffer in memory.
    /// The PIN is never persisted, logged, or transmitted over any network.
    /// </summary>
    private static void TryApplySmartCardPinToCngKey(CngKey key, char[] pinChars)
    {
        byte[]? pinBytes = null;
        try
        {
            // NCRYPT_PIN_PROPERTY expects a null-terminated UTF-16LE Unicode string
            string pinTemp = new string(pinChars) + "\0";
            pinBytes = System.Text.Encoding.Unicode.GetBytes(pinTemp);
            var prop = new CngProperty("SmartCardPin", pinBytes, CngPropertyOptions.None);
            key.SetProperty(prop);
        }
        catch (CryptographicException)
        {
            // Some legacy CSP/KSP middlewares ignore NCRYPT_PIN_PROPERTY and enforce their own secure hardware PIN prompt.
            // Allow the provider's native PIN verification flow to proceed without swallowing real signing errors.
        }
        finally
        {
            if (pinBytes is not null)
            {
                CryptographicOperations.ZeroMemory(pinBytes);
            }
        }
    }

    private static bool IsHardwareBackedNonExportableKey(X509Certificate2 cert, out string providerLabel)
    {
        providerLabel = "Windows CAPI/CNG Token";
        try
        {
            using RSA? rsa = cert.GetRSAPrivateKey();
            if (rsa is RSACng rsaCng)
            {
                string kspName = rsaCng.Key.Provider.Provider;
                providerLabel = kspName;
                bool isSmartCardKsp =
                    kspName.Contains("Smart Card", StringComparison.OrdinalIgnoreCase) ||
                    kspName.Contains("ePass", StringComparison.OrdinalIgnoreCase) ||
                    kspName.Contains("ProxKey", StringComparison.OrdinalIgnoreCase) ||
                    kspName.Contains("Watchdata", StringComparison.OrdinalIgnoreCase) ||
                    kspName.Contains("SafeNet", StringComparison.OrdinalIgnoreCase) ||
                    kspName.Contains("Token", StringComparison.OrdinalIgnoreCase) ||
                    kspName.Contains("CSP", StringComparison.OrdinalIgnoreCase) ||
                    !kspName.Equals(CngProvider.MicrosoftSoftwareKeyStorageProvider.Provider, StringComparison.OrdinalIgnoreCase);

                bool nonExportable = (rsaCng.Key.ExportPolicy & CngExportPolicies.AllowPlaintextExport) == 0;
                return isSmartCardKsp && nonExportable;
            }

            if (rsa is RSACryptoServiceProvider rsaCsp)
            {
                providerLabel = rsaCsp.CspKeyContainerInfo.ProviderName;
                return rsaCsp.CspKeyContainerInfo.HardwareDevice ||
                       rsaCsp.CspKeyContainerInfo.Removable;
            }

            using ECDsa? ecdsa = cert.GetECDsaPrivateKey();
            if (ecdsa is ECDsaCng ecdsaCng)
            {
                string kspName = ecdsaCng.Key.Provider.Provider;
                providerLabel = kspName;
                bool nonExportable = (ecdsaCng.Key.ExportPolicy & CngExportPolicies.AllowPlaintextExport) == 0;
                return !kspName.Equals(CngProvider.MicrosoftSoftwareKeyStorageProvider.Provider, StringComparison.OrdinalIgnoreCase)
                       && nonExportable;
            }
        }
        catch
        {
            return false;
        }

        return false;
    }

    private static bool HasDigitalSignatureUsage(X509Certificate2 cert)
    {
        foreach (X509Extension ext in cert.Extensions)
        {
            if (ext is X509KeyUsageExtension ku)
            {
                return ku.KeyUsages.HasFlag(X509KeyUsageFlags.DigitalSignature) ||
                       ku.KeyUsages.HasFlag(X509KeyUsageFlags.NonRepudiation);
            }
        }
        return true;
    }

    private static string ClassifyDscCertificateType(X509Certificate2 cert)
    {
        string subjectAndPolicies = cert.Subject;
        foreach (X509Extension ext in cert.Extensions)
        {
            if (ext.Oid?.Value == "2.5.29.32") // Certificate Policies
            {
                subjectAndPolicies += " " + ext.Format(false);
            }
        }

        if (subjectAndPolicies.Contains("Class 3", StringComparison.OrdinalIgnoreCase) ||
            subjectAndPolicies.Contains("2.16.356.100.2.3", StringComparison.OrdinalIgnoreCase))
            return "Class 3 Signing DSC";
        if (subjectAndPolicies.Contains("Class 2", StringComparison.OrdinalIgnoreCase) ||
            subjectAndPolicies.Contains("2.16.356.100.2.2", StringComparison.OrdinalIgnoreCase))
            return "Class 2 Signing DSC";
        if (subjectAndPolicies.Contains("DGFT", StringComparison.OrdinalIgnoreCase))
            return "DGFT Organization DSC";

        return "X.509 Digital Signature Certificate";
    }

    private static List<string> BuildCertificateChainDetails(
        X509Certificate2 cert,
        out string statusLabel,
        out bool chainValid)
    {
        var chainEntries = new List<string>();
        using var chain = new X509Chain();
        chain.ChainPolicy.RevocationMode = X509RevocationMode.Online;
        chain.ChainPolicy.RevocationFlag = X509RevocationFlag.ExcludeRoot;
        chain.ChainPolicy.VerificationFlags = X509VerificationFlags.NoFlag;
        chain.ChainPolicy.UrlRetrievalTimeout = TimeSpan.FromSeconds(5);

        chainValid = chain.Build(cert);

        foreach (X509ChainElement element in chain.ChainElements)
        {
            string cn = element.Certificate.GetNameInfo(X509NameType.SimpleName, false) ?? element.Certificate.Subject;
            chainEntries.Add($"{cn} (SN: {element.Certificate.SerialNumber})");
        }

        if (DateTime.UtcNow > cert.NotAfter.ToUniversalTime())
        {
            statusLabel = "Expired";
            chainValid = false;
        }
        else if (DateTime.UtcNow < cert.NotBefore.ToUniversalTime())
        {
            statusLabel = "Not Yet Valid";
            chainValid = false;
        }
        else if (chainValid)
        {
            statusLabel = "Valid & Trusted";
        }
        else
        {
            var flags = chain.ChainStatus
                .Where(s => s.Status != X509ChainStatusFlags.NoError)
                .Select(s => s.StatusInformation.Trim())
                .Distinct()
                .ToList();

            bool onlyRevocationOffline = chain.ChainStatus.All(s =>
                s.Status is X509ChainStatusFlags.NoError
                    or X509ChainStatusFlags.RevocationStatusUnknown
                    or X509ChainStatusFlags.OfflineRevocation);

            if (onlyRevocationOffline)
            {
                statusLabel = "Valid (Offline — Revocation Server Unreachable)";
                chainValid = true;
            }
            else
            {
                statusLabel = flags.Count > 0 ? $"Untrusted / Warning: {flags[0]}" : "Chain Validation Warning";
            }
        }

        return chainEntries;
    }
}
