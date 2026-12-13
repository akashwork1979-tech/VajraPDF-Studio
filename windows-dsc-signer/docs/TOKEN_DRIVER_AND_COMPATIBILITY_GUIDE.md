# USB DSC Token Driver, Middleware & Compatibility Guide (Windows 10 / 11)

## 1. Strict Compatibility Policy (No Fake Support Claims)
Universal Knowledge Hub – Windows USB DSC Signer **never** hardcodes a token as "Supported" unless:
1. The official manufacturer 64-bit driver/middleware is installed on Windows 10/11, AND
2. A live hardware probe via **Windows CAPI/CNG** (`CurrentUser\My` hardware CSP/KSP) or **PKCS#11** (`C_GetSlotList(WithTokenPresent)`) succeeds with the physical USB DSC token plugged in.

If a token's driver is missing or incompatible, the app explicitly displays `DriverMissing` or `UnsupportedOrUnverified` in **Tab 3 (USB Token Compatibility)**.

---

## 2. Authorized Middleware Setup Instructions

| USB DSC Token | Authorized Middleware to Install | Default 64-bit PKCS#11 DLL Path | Windows CAPI/CNG |
|---|---|---|---|
| **ePass2003 (Feitian)** | Official ePass2003 Token Manager / PKI Middleware (from CA portal or token virtual CD) | `C:\Windows\System32\eps2003csp11.dll` | Yes (CSP/KSP) |
| **ProxKey (Watchdata)** | Official ProxKey Token Tool (`WD ProxKey` setup from token virtual CD) | `C:\Windows\System32\SignatureP11.dll` or `wdpkcs.dll` | Yes (CSP/KSP) |
| **WatchData StarKey / WD** | Official WatchData CSP/PKCS#11 Middleware | `C:\Windows\System32\WDPKCS.dll` | Yes |
| **SafeNet eToken / Thales** | SafeNet Authentication Client (SAC) 64-bit | `C:\Windows\System32\eTPKCS11.dll` | Yes |
| **mToken CryptoIDA (HyperPKI)** | HyperPKI mToken Driver (64-bit) | `C:\Windows\System32\mtoken_pkcs11.dll` | Yes |
| **Other PKCS#11 / Smart Card Tokens** | Vendor 64-bit PKCS#11 DLL | Click **Browse PKCS#11 DLL** in the app header | Automatic if CSP/KSP registered |

---

## 3. Windows 10 & Windows 11 Prerequisites
1. Ensure the **Smart Card (`SCardSvr`)** Windows service is running (`services.msc` -> Smart Card -> Automatic).
2. Install **64-bit** vendor middleware (do not mix 32-bit-only PKCS#11 DLLs with the 64-bit desktop app).
3. Install your Certifying Authority's **CCA India Root CA** and **Intermediate CA** certificates in Windows **Trusted Root Certification Authorities** (`certmgr.msc`) so chain validation and Adobe Acrobat verification show green trust.
4. Plug the USB DSC token directly into a motherboard USB port (avoid unpowered USB hubs).
