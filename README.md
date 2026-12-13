# VajraPDF Studio — Offline-First Native Android PDF Reader & E-Sign Suite

A 100% offline, zero-login, production-ready Native Android PDF Reader, Digital Signature Studio (टोकन / सिग्नेचर), and PDF Utility Suite built with **Kotlin**, **Jetpack Compose (Material 3)**, **Android PdfRenderer**, **Room**, **DataStore**, **PdfBox-Android**, and **BouncyCastle PKCS#12**.

## Zero-Cloud & Privacy Guarantee
- **No Login / No Accounts**: Zero Firebase, zero OAuth, zero backend servers, zero API keys.
- **Zero Internet Permission**: Does not declare `android.permission.INTERNET`. Every document stays exclusively on-device.
- **Android 11–15 Scoped Storage Compliant**: Exclusively uses Storage Access Framework (`ActivityResultContracts.OpenDocument`, `OpenMultipleDocuments`, `CreateDocument`) and `FileProvider`.

## Core Capabilities
1. **Advanced PDF Reader**: Vertical & Horizontal scrolling, 1x–5x Pinch-to-Zoom & Double-Tap zoom, Fit-to-Width / Fit-to-Page, Smart Night Mode inversion & Sepia Eye-Comfort filter, Full-Text Search with match navigation, English & Hindi Text-to-Speech (`TextToSpeech`), Bookmarks, Outline (TOC), Page-Jump Scrubber, and Thumbnail Strip.
2. **Digital Signature & E-Sign Studio**: Smooth Canvas Draw Pad (Black/Blue/Red ink + stroke width), Typed Calligraphic Signatures + Official Stamps, Transparent PNG Gallery Import, and **PKCS#12 (`.pfx` / `.p12`) X.509 Cryptographic Signing** using BouncyCastle CMS + PdfBox `saveIncremental`.
3. **Complete Offline PDF Toolkit**: Merge PDFs with reordering, Split & Extract page ranges (`1-5, 8, 10-12`), Image to PDF & PDF to PNG/JPG Export, Rotate & Reorder Pages, Smart Image Re-encoding Compression (Low/Medium/High), AES-256 Password Protect & Unlock, and Custom Watermark + Automatic Page Numbering.

## Prerequisites
- **Android Studio Ladybug (2024.2.1)** or newer
- **JDK 17** (bundled with Android Studio)
- **Android SDK 35** (Android 15)

## Quick Start in Android Studio
1. Extract `VajraPDF-Studio-Android.zip`.
2. Open Android Studio -> **Open** -> select the extracted `VajraPDFStudio` folder.
3. Wait for Gradle Sync to download `pdfbox-android`, `bcpkix-jdk18on`, Compose Material 3, and Room dependencies.
4. Click **Run (Shift+F10)** on an Android 8.0+ (API 26–35) emulator or physical device.

## Command-Line APK Build
```bash
# Build Debug APK (generates app/build/outputs/apk/debug/app-debug.apk)
./gradlew assembleDebug

# Build Minified Release APK (requires signingConfig in app/build.gradle.kts)
./gradlew assembleRelease

# Run Kotlin & Compose unit/lint verification
./gradlew lintDebug
```

## Push to GitHub
```bash
cd VajraPDFStudio
git init
git branch -M main
git add .
git commit -m "Initial commit: VajraPDF Studio offline Android PDF & E-Sign app"
git remote add origin https://github.com/<your-username>/vajrapdf-studio-android.git
git push -u origin main
```
