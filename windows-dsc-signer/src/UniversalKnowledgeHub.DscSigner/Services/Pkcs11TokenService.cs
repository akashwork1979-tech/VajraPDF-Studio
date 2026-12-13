using System.IO;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using Net.Pkcs11Interop.Common;
using Net.Pkcs11Interop.HighLevelAPI;
using UniversalKnowledgeHub.DscSigner.Models;

namespace UniversalKnowledgeHub.DscSigner.Services;

/// <summary>
/// Integrates directly with vendor-installed PKCS#11 USB DSC token middleware DLLs on Windows 10/11.
/// Tokens (ePass2003, ProxKey, WatchData, SafeNet, mToken, etc.) are ONLY marked Supported
/// after an actual live PKCS#11 library load + C_GetSlotList(WithTokenPresent) probe succeeds.
/// PINs are verified strictly by the USB token hardware, never logged or saved, and zeroized immediately.
/// </summary>
public sealed class Pkcs11TokenService
{
    private static readonly Pkcs11InteropFactories Factories = new();

    private static readonly (string VendorName, string[] CandidateDllPaths)[] KnownVendorMiddlewares =
    {
        (
            "ePass2003 (Feitian)",
            new[]
            {
                @"C:\Windows\System32\eps2003csp11.dll",
                @"C:\Windows\System32\eps2003csp11v2.dll",
                @"C:\Windows\SysWOW64\eps2003csp11.dll"
            }
        ),
        (
            "ProxKey (Watchdata / WD)",
            new[]
            {
                @"C:\Windows\System32\SignatureP11.dll",
                @"C:\Windows\System32\wdpkcs.dll",
                @"C:\Program Files\ProxKey\ProxKeyCSP\wdpkcs.dll",
                @"C:\Program Files (x86)\ProxKey\ProxKeyCSP\wdpkcs.dll"
            }
        ),
        (
            "WatchData PROXKey / StarKey",
            new[]
            {
                @"C:\Windows\System32\Watchdata\Watchdata Brazil CSP v1.0\WDPKCS.dll",
                @"C:\Windows\System32\WDPKCS.dll"
            }
        ),
        (
            "SafeNet eToken / Thales",
            new[]
            {
                @"C:\Windows\System32\eTPKCS11.dll",
                @"C:\Windows\System32\eTpkcs11.dll"
            }
        ),
        (
            "mToken CryptoIDA (HyperPKI)",
            new[]
            {
                @"C:\Windows\System32\mtoken_pkcs11.dll",
                @"C:\Windows\System32\ShuttleCsp11_3003.dll"
            }
        )
    };

    /// <summary>
    /// Probes installed vendor PKCS#11 middleware DLLs and verifies live USB token connectivity.
    /// Never claims a token is supported unless the real driver loads and enumerates a present token.
    /// </summary>
    public (IReadOnlyList<DscTokenInfo> Tokens, IReadOnlyList<DscCertificateInfo> Certificates) ProbeConnectedTokens(
        string? customValidatedMiddlewareDll = null)
    {
        var detectedTokens = new List<DscTokenInfo>();
        var detectedCertificates = new List<DscCertificateInfo>();

        var probeList = new List<(string VendorName, string DllPath)>();

        if (!string.IsNullOrWhiteSpace(customValidatedMiddlewareDll) && File.Exists(customValidatedMiddlewareDll))
        {
            probeList.Add(("Custom Vendor PKCS#11 Middleware", customValidatedMiddlewareDll));
        }

        foreach (var (vendorName, candidates) in KnownVendorMiddlewares)
        {
            string? existingDll = candidates.FirstOrDefault(File.Exists);
            if (existingDll is null)
            {
                detectedTokens.Add(new DscTokenInfo
                {
                    TokenId = $"missing-{vendorName}",
                    DisplayName = vendorName,
                    Manufacturer = vendorName,
                    ProviderType = TokenProviderType.Pkcs11Middleware,
                    CompatibilityStatus = TokenCompatibilityStatus.DriverMissing,
                    DiagnosticMessage = "Authorized manufacturer middleware DLL not installed on this Windows PC."
                });
                continue;
            }

            probeList.Add((vendorName, existingDll));
        }

        foreach (var (vendorName, dllPath) in probeList.DistinctBy(p => p.DllPath, StringComparer.OrdinalIgnoreCase))
        {
            try
            {
                using IPkcs11Library library = Factories.Pkcs11LibraryFactory.LoadPkcs11Library(
                    Factories,
                    dllPath,
                    AppType.MultiThreaded);

                List<ISlot> slotsWithToken = library.GetSlotList(SlotsType.WithTokenPresent);
                if (slotsWithToken.Count == 0)
                {
                    continue;
                }

                foreach (ISlot slot in slotsWithToken)
                {
                    ISlotInfo slotInfo = slot.GetSlotInfo();
                    ITokenInfo tokenInfo = slot.GetTokenInfo();

                    var tokenFlags = tokenInfo.TokenFlags;
                    var tokenRecord = new DscTokenInfo
                    {
                        TokenId = $"{dllPath}::{slot.SlotId}",
                        DisplayName = string.IsNullOrWhiteSpace(tokenInfo.Label) ? vendorName : tokenInfo.Label.Trim(),
                        Manufacturer = tokenInfo.ManufacturerId?.Trim() ?? vendorName,
                        SerialNumber = tokenInfo.SerialNumber?.Trim() ?? "Unknown",
                        ReaderOrSlotName = slotInfo.SlotDescription?.Trim() ?? $"Slot {slot.SlotId}",
                        ProviderType = TokenProviderType.Pkcs11Middleware,
                        MiddlewareLibraryPath = dllPath,
                        CompatibilityStatus = TokenCompatibilityStatus.SupportedVerified,
                        DiagnosticMessage = $"Verified live via PKCS#11 ({Path.GetFileName(dllPath)}).",
                        IsPinLocked = tokenFlags.UserPinLocked,
                        IsPinFinalTry = tokenFlags.UserPinFinalTry,
                        IsPinCountLow = tokenFlags.UserPinCountLow,
                        SlotId = slot.SlotId
                    };
                    detectedTokens.Add(tokenRecord);

                    // Enumerate public X.509 certificate objects (readable without PIN on standard tokens)
                    using ISession roSession = slot.OpenSession(SessionType.ReadOnly);
                    var certTemplate = new List<IObjectAttribute>
                    {
                        roSession.Factories.ObjectAttributeFactory.Create(CKA.CKA_CLASS, CKO.CKO_CERTIFICATE),
                        roSession.Factories.ObjectAttributeFactory.Create(CKA.CKA_CERTIFICATE_TYPE, CKC.CKC_X_509)
                    };

                    List<IObjectHandle> certHandles = roSession.FindAllObjects(certTemplate);
                    foreach (IObjectHandle handle in certHandles)
                    {
                        var attrs = roSession.GetAttributeValue(handle, new List<CKA> { CKA.CKA_VALUE, CKA.CKA_ID, CKA.CKA_LABEL });
                        byte[] rawCert = attrs[0].GetValueAsByteArray();
                        byte[] objId = attrs[1].GetValueAsByteArray();
                        if (rawCert is null || rawCert.Length == 0) continue;

                        using var x509 = new X509Certificate2(rawCert);
                        bool validTime = DateTime.UtcNow >= x509.NotBefore.ToUniversalTime() &&
                                         DateTime.UtcNow <= x509.NotAfter.ToUniversalTime();

                        detectedCertificates.Add(new DscCertificateInfo
                        {
                            Thumbprint = x509.Thumbprint ?? string.Empty,
                            HolderName = x509.GetNameInfo(X509NameType.SimpleName, false) ?? x509.Subject,
                            IssuerName = x509.GetNameInfo(X509NameType.SimpleName, true) ?? x509.Issuer,
                            SerialNumber = x509.SerialNumber ?? string.Empty,
                            ValidFromUtc = x509.NotBefore.ToUniversalTime(),
                            ExpiryDateUtc = x509.NotAfter.ToUniversalTime(),
                            CertificateType = "Hardware PKCS#11 Signing DSC",
                            CertificateChain = BuildChainSummary(x509),
                            CertificateStatus = validTime ? "Valid on USB Token" : "Expired / Outside Validity",
                            IsValidForSigning = validTime && !tokenFlags.UserPinLocked,
                            IsHardwareBacked = true,
                            ProviderType = TokenProviderType.Pkcs11Middleware,
                            TokenLabel = tokenRecord.DisplayName,
                            MiddlewareLibraryPath = dllPath,
                            Pkcs11SlotId = slot.SlotId,
                            Pkcs11ObjectId = objId,
                            RawCertificateBytes = rawCert
                        });
                    }
                }
            }
            catch (Pkcs11Exception pex)
            {
                detectedTokens.Add(new DscTokenInfo
                {
                    TokenId = $"err-{dllPath}",
                    DisplayName = vendorName,
                    Manufacturer = vendorName,
                    ProviderType = TokenProviderType.Pkcs11Middleware,
                    MiddlewareLibraryPath = dllPath,
                    CompatibilityStatus = TokenCompatibilityStatus.UnsupportedOrUnverified,
                    DiagnosticMessage = $"PKCS#11 compatibility probe failed ({pex.RV}). Verify 64-bit vendor driver."
                });
            }
            catch (Exception ex)
            {
                detectedTokens.Add(new DscTokenInfo
                {
                    TokenId = $"err-{dllPath}",
                    DisplayName = vendorName,
                    Manufacturer = vendorName,
                    ProviderType = TokenProviderType.Pkcs11Middleware,
                    MiddlewareLibraryPath = dllPath,
                    CompatibilityStatus = TokenCompatibilityStatus.Error,
                    DiagnosticMessage = $"Middleware load error: {ex.Message}"
                });
            }
        }

        return (detectedTokens, detectedCertificates);
    }

    /// <summary>
    /// Authenticates directly with the USB DSC token using the user's PIN (never stored or logged),
    /// executes C_Sign inside the USB token hardware with CKM_SHA256_RSA_PKCS, logs out, and zeroizes PIN memory.
    /// Strictly respects token PIN retry limits by never retrying automatically on CKR_PIN_INCORRECT.
    /// </summary>
    public byte[] SignDataInsideToken(
        DscCertificateInfo certificate,
        byte[] dataToSign,
        char[] pinChars)
    {
        if (string.IsNullOrWhiteSpace(certificate.MiddlewareLibraryPath) || !File.Exists(certificate.MiddlewareLibraryPath))
        {
            throw new FileNotFoundException("PKCS#11 token middleware DLL not found. Please install the authorized vendor driver.");
        }
        if (pinChars is null || pinChars.Length == 0)
        {
            throw new ArgumentException("USB DSC Token PIN is required.");
        }

        byte[] pinBytes = Encoding.UTF8.GetBytes(pinChars);
        try
        {
            using IPkcs11Library library = Factories.Pkcs11LibraryFactory.LoadPkcs11Library(
                Factories,
                certificate.MiddlewareLibraryPath,
                AppType.MultiThreaded);

            ISlot? targetSlot = library.GetSlotList(SlotsType.WithTokenPresent)
                .FirstOrDefault(s => s.SlotId == certificate.Pkcs11SlotId);

            if (targetSlot is null)
            {
                throw new InvalidOperationException("USB DSC Token was disconnected. Please reinsert the token and try again.");
            }

            ITokenInfo preInfo = targetSlot.GetTokenInfo();
            if (preInfo.TokenFlags.UserPinLocked)
            {
                throw new UnauthorizedAccessException(
                    "USB DSC Token PIN is LOCKED due to too many failed attempts. Unlock via vendor Token Manager before retrying.");
            }

            using ISession session = targetSlot.OpenSession(SessionType.ReadOnly);
            bool loggedIn = false;
            try
            {
                session.Login(CKU.CKU_USER, pinBytes);
                loggedIn = true;

                var keyTemplate = new List<IObjectAttribute>
                {
                    session.Factories.ObjectAttributeFactory.Create(CKA.CKA_CLASS, CKO.CKO_PRIVATE_KEY),
                    session.Factories.ObjectAttributeFactory.Create(CKA.CKA_SIGN, true)
                };

                if (certificate.Pkcs11ObjectId is { Length: > 0 })
                {
                    keyTemplate.Add(session.Factories.ObjectAttributeFactory.Create(CKA.CKA_ID, certificate.Pkcs11ObjectId));
                }

                List<IObjectHandle> keys = session.FindAllObjects(keyTemplate);
                if (keys.Count == 0)
                {
                    throw new CryptographicException("No matching hardware signing private key found on the USB DSC token.");
                }

                // Private key NEVER leaves the token: hashing + RSA PKCS#1 v1.5 signing happens inside hardware
                using IMechanism mechanism = session.Factories.MechanismFactory.Create(CKM.CKM_SHA256_RSA_PKCS);
                return session.Sign(mechanism, keys[0], dataToSign);
            }
            catch (Pkcs11Exception pex) when (pex.RV == CKR.CKR_PIN_INCORRECT)
            {
                ITokenInfo postInfo = targetSlot.GetTokenInfo();
                string retryHint = postInfo.TokenFlags.UserPinLocked
                    ? "Token PIN is now LOCKED."
                    : postInfo.TokenFlags.UserPinFinalTry
                        ? "WARNING: This is your FINAL PIN attempt before the token locks!"
                        : postInfo.TokenFlags.UserPinCountLow
                            ? "Warning: Low PIN retries remaining."
                            : "Please verify your USB Token PIN carefully.";

                throw new UnauthorizedAccessException($"Incorrect USB DSC Token PIN. {retryHint}", pex);
            }
            catch (Pkcs11Exception pex) when (pex.RV == CKR.CKR_PIN_LOCKED)
            {
                throw new UnauthorizedAccessException(
                    "USB DSC Token PIN is LOCKED. Use your official vendor token utility to unblock it.", pex);
            }
            catch (Pkcs11Exception pex) when (pex.RV == CKR.CKR_PIN_LEN_RANGE)
            {
                throw new UnauthorizedAccessException("Entered PIN length is outside the token's allowed range.", pex);
            }
            finally
            {
                if (loggedIn)
                {
                    try { session.Logout(); } catch { /* ignore logout error on disconnect */ }
                }
            }
        }
        finally
        {
            CryptographicOperations.ZeroMemory(pinBytes);
        }
    }

    private static List<string> BuildChainSummary(X509Certificate2 cert)
    {
        var list = new List<string>();
        using var chain = new X509Chain();
        chain.ChainPolicy.RevocationMode = X509RevocationMode.NoCheck;
        chain.Build(cert);
        foreach (X509ChainElement el in chain.ChainElements)
        {
            list.Add(el.Certificate.GetNameInfo(X509NameType.SimpleName, false) ?? el.Certificate.Subject);
        }
        return list;
    }
}
