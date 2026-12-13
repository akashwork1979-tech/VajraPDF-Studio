# Universal Knowledge Hub – Windows USB DSC Digital Signature System

A native **Windows 10 & Windows 11 (64-bit) C# / .NET 8 WPF Desktop Application** for real hardware USB DSC Token PDF digital signing and cryptographic signature verification, designed as the Windows companion to the **Universal Knowledge Hub / VajraPDF Studio** Android app.

## Key Capabilities
- **Real Hardware USB DSC Token Integration**: Uses Windows Cryptographic API (**CAPI/CNG**) and native **PKCS#11** middleware (`Pkcs11Interop`) with live PC/SC (`winscard.dll`) + WMI USB hot-plug detection.
- **No Fake / Demo Signing**: Private keys NEVER leave the USB DSC hardware token. Tokens (ePass2003, ProxKey, WatchData, SafeNet, mToken, etc.) are ONLY shown as supported after an actual live driver/hardware probe succeeds.
- **Secure PIN Authentication**: Hardware-verified PIN dialog; PIN is zeroized from memory immediately, never saved, never logged, never sent to any server, and strictly respects token PIN retry limits.
- **PAdES / CMS Cryptographic Signing**: Uses iText 7 + BouncyCastle (`PdfSigner.CryptoStandard.CADES`, `SHA-256`) with incremental append mode for multiple signatures, optional RFC 3161 Timestamp Authority (TSA), and OCSP/CRL LTV embedding. Original PDF stays intact via Save As.
- **Signature Verification**: Verifies CMS cryptographic integrity, whole-document modification status, Windows Trusted Root CA chain, RFC 3161 timestamp imprint, and OCSP/CRL revocation status.
- **Android Companion Transfer (Zero Cloud)**: Opt-in private Wi-Fi LAN QR transfer (one-time random 24-byte token, 10-minute auto-expiry) plus USB MTP / user-selected file sharing to import signed PDFs into the Android app.

## Build & Create Windows EXE Installer
1. Install [.NET 8.0 SDK](https://dotnet.microsoft.com/download/dotnet/8.0) on Windows 10/11 (64-bit).
2. Optional (for `.exe` installer): Install [Inno Setup 6](https://jrsoftware.org/isdl.php).
3. Open PowerShell in this folder and run:
   ```powershell
   .\build-windows-release.ps1
   ```
4. The self-contained Windows application publishes to `.\publish\win-x64\`, and the EXE installer compiles to `.\dist-installer\UniversalKnowledgeHub-DSC-Signer-Setup-v1.0.0-win-x64.exe`.
