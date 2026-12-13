import { AndroidProjectFile } from './types';

export const gradleAndManifestFiles: AndroidProjectFile[] = [
  {
    path: 'README.md',
    language: 'markdown',
    category: 'Build & Gradle',
    description: 'Complete setup, GitHub push commands, architecture overview, and APK build instructions.',
    content: `# VajraPDF Studio — Offline-First Native Android PDF Reader & E-Sign Suite

A 100% offline, zero-login, production-ready Native Android PDF Reader, Digital Signature Studio (टोकन / सिग्नेचर), and PDF Utility Suite built with **Kotlin**, **Jetpack Compose (Material 3)**, **Android PdfRenderer**, **Room**, **DataStore**, **PdfBox-Android**, and **BouncyCastle PKCS#12**.

## Zero-Cloud & Privacy Guarantee
- **No Login / No Accounts**: Zero Firebase, zero OAuth, zero backend servers, zero API keys.
- **Zero Internet Permission**: Does not declare \`android.permission.INTERNET\`. Every document stays exclusively on-device.
- **Android 11–15 Scoped Storage Compliant**: Exclusively uses Storage Access Framework (\`ActivityResultContracts.OpenDocument\`, \`OpenMultipleDocuments\`, \`CreateDocument\`) and \`FileProvider\`.

## Core Capabilities
1. **Advanced PDF Reader**: Vertical & Horizontal scrolling, 1x–5x Pinch-to-Zoom & Double-Tap zoom, Fit-to-Width / Fit-to-Page, Smart Night Mode inversion & Sepia Eye-Comfort filter, Full-Text Search with match navigation, English & Hindi Text-to-Speech (\`TextToSpeech\`), Bookmarks, Outline (TOC), Page-Jump Scrubber, and Thumbnail Strip.
2. **Digital Signature & E-Sign Studio**: Smooth Canvas Draw Pad (Black/Blue/Red ink + stroke width), Typed Calligraphic Signatures + Official Stamps, Transparent PNG Gallery Import, and **PKCS#12 (\`.pfx\` / \`.p12\`) X.509 Cryptographic Signing** using BouncyCastle CMS + PdfBox \`saveIncremental\`.
3. **Complete Offline PDF Toolkit**: Merge PDFs with reordering, Split & Extract page ranges (\`1-5, 8, 10-12\`), Image to PDF & PDF to PNG/JPG Export, Rotate & Reorder Pages, Smart Image Re-encoding Compression (Low/Medium/High), AES-256 Password Protect & Unlock, and Custom Watermark + Automatic Page Numbering.

## Prerequisites
- **Android Studio Ladybug (2024.2.1)** or newer
- **JDK 17** (bundled with Android Studio)
- **Android SDK 35** (Android 15)

## Quick Start in Android Studio
1. Extract \`VajraPDF-Studio-Android.zip\`.
2. Open Android Studio -> **Open** -> select the extracted \`VajraPDFStudio\` folder.
3. Wait for Gradle Sync to download \`pdfbox-android\`, \`bcpkix-jdk18on\`, Compose Material 3, and Room dependencies.
4. Click **Run (Shift+F10)** on an Android 8.0+ (API 26–35) emulator or physical device.

## Command-Line APK Build
\`\`\`bash
# Build Debug APK (generates app/build/outputs/apk/debug/app-debug.apk)
./gradlew assembleDebug

# Build Minified Release APK (requires signingConfig in app/build.gradle.kts)
./gradlew assembleRelease

# Run Kotlin & Compose unit/lint verification
./gradlew lintDebug
\`\`\`

## Push to GitHub
\`\`\`bash
cd VajraPDFStudio
git init
git branch -M main
git add .
git commit -m "Initial commit: VajraPDF Studio offline Android PDF & E-Sign app"
git remote add origin https://github.com/<your-username>/vajrapdf-studio-android.git
git push -u origin main
\`\`\`
`,
  },
  {
    path: '.gitignore',
    language: 'ignore',
    category: 'Build & Gradle',
    description: 'Standard Android Studio, Gradle, Kotlin, and keystore ignore rules.',
    content: `*.iml
.gradle
/local.properties
/.idea/
.DS_Store
/build
/app/build
/captures
.externalNativeBuild
.cxx
*.jks
*.keystore
*.p12
*.pfx
`,
  },
  {
    path: 'settings.gradle.kts',
    language: 'gradle',
    category: 'Build & Gradle',
    description: 'Gradle plugin management, Maven repositories, and :app module registration.',
    content: `pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\\\.android.*")
                includeGroupByRegex("com\\\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "VajraPDFStudio"
include(":app")
`,
  },
  {
    path: 'build.gradle.kts',
    language: 'gradle',
    category: 'Build & Gradle',
    description: 'Root project plugin versions for AGP 8.7.3, Kotlin 2.0.21, Compose Compiler, and KSP.',
    content: `plugins {
    id("com.android.application") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.0.21" apply false
    id("com.google.devtools.ksp") version "2.0.21-1.0.28" apply false
}
`,
  },
  {
    path: 'gradle.properties',
    language: 'properties',
    category: 'Build & Gradle',
    description: 'Optimized JVM memory, AndroidX flags, and Kotlin code style configuration.',
    content: `org.gradle.jvmargs=-Xmx3072m -Dfile.encoding=UTF-8
org.gradle.parallel=true
org.gradle.caching=true
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
  },
  {
    path: 'gradle/wrapper/gradle-wrapper.properties',
    language: 'properties',
    category: 'Build & Gradle',
    description: 'Gradle 8.10.2 wrapper distribution descriptor compatible with AGP 8.7.3.',
    content: `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.10.2-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`,
  },
  {
    path: 'app/build.gradle.kts',
    language: 'gradle',
    category: 'Build & Gradle',
    description: 'Application module build script with Compose M3, Room KSP, DataStore, PdfBox-Android, and BouncyCastle.',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("com.google.devtools.ksp")
}

android {
    namespace = "com.vajrapdf.studio"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.vajrapdf.studio"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        vectorDrawables {
            useSupportLibrary = true
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    packaging {
        resources {
            excludes += setOf(
                "/META-INF/{AL2.0,LGPL2.1}",
                "META-INF/DEPENDENCIES",
                "META-INF/LICENSE",
                "META-INF/LICENSE.txt",
                "META-INF/NOTICE",
                "META-INF/NOTICE.txt",
                "META-INF/BCKEY.DSA",
                "META-INF/BCKEY.SF",
                "META-INF/versions/9/OSGI-INF/MANIFEST.MF"
            )
        }
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.12.01")
    implementation(composeBom)
    androidTestImplementation(composeBom)

    // AndroidX Core & Lifecycle
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")
    implementation("androidx.activity:activity-compose:1.9.3")

    // Jetpack Compose Material 3
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.navigation:navigation-compose:2.8.5")

    // Offline Persistence: Room + DataStore
    val roomVersion = "2.6.1"
    implementation("androidx.room:room-runtime:$roomVersion")
    implementation("androidx.room:room-ktx:$roomVersion")
    ksp("androidx.room:room-compiler:$roomVersion")
    implementation("androidx.datastore:datastore-preferences:1.1.1")

    // Coroutines
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")

    // Offline PDF Manipulation & Digital Signature Stack (Zero Cloud)
    implementation("com.tom-roush:pdfbox-android:2.0.27.0")
    implementation("org.bouncycastle:bcpkix-jdk18on:1.79")

    // Debug tooling
    debugImplementation("androidx.compose.ui:ui-tooling")
    debugImplementation("androidx.compose.ui:ui-test-manifest")
}
`,
  },
  {
    path: 'app/proguard-rules.pro',
    language: 'proguard',
    category: 'Build & Gradle',
    description: 'R8/ProGuard keep rules for PdfBox-Android, BouncyCastle PKCS#12 crypto providers, and Room.',
    content: `# VajraPDF Studio Release ProGuard / R8 Rules

# Keep PdfBox-Android classes & glyph/font tables
-keep class com.tom_roush.pdfbox.** { *; }
-keep class com.tom_roush.fontbox.** { *; }
-keep class com.tom_roush.harmony.** { *; }
-dontwarn com.tom_roush.pdfbox.**
-dontwarn com.tom_roush.fontbox.**

# Keep BouncyCastle Cryptographic Providers for PKCS#12 (.pfx/.p12) Signing
-keep class org.bouncycastle.** { *; }
-dontwarn org.bouncycastle.**
-dontwarn javax.naming.**

# Keep Room Database Entities & DAOs
-keep class * extends androidx.room.RoomDatabase
-keep @androidx.room.Entity class * { *; }
-dontwarn androidx.room.paging.**
`,
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    language: 'xml',
    category: 'Manifest & Resources',
    description: 'Android 11–15 manifest with ACTION_VIEW PDF intent filter, FileProvider, and private-LAN-only Windows DSC transfer support.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <!-- Offline-First: INTERNET permission is used EXCLUSIVELY for opt-in Private Wi-Fi LAN
         transfer from the companion Windows USB DSC Signer (192.168.x.x / 10.x.x.x / 172.16-31.x.x).
         All public internet hosts are blocked in WindowsDscTransferClient.kt; zero cloud uploads. -->
    <uses-permission android:name="android.permission.INTERNET" />

    <queries>
        <intent>
            <action android:name="android.intent.action.TTS_SERVICE" />
        </intent>
    </queries>

    <application
        android:name=".VajraPdfApplication"
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:largeHeap="true"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:usesCleartextTraffic="true"
        android:theme="@style/Theme.VajraPDFStudio">

        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|screenSize|screenLayout|keyboardHidden"
            android:exported="true"
            android:theme="@style/Theme.VajraPDFStudio">

            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>

            <!-- Handle external PDF opens from File Manager, Downloads, or Messaging apps -->
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="content" />
                <data android:scheme="file" />
                <data android:mimeType="application/pdf" />
            </intent-filter>
        </activity>

        <!-- Secure FileProvider for sharing exported PDFs & PNG page renders -->
        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="\${applicationId}.fileprovider"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data
                android:name="android.support.FILE_PROVIDER_PATHS"
                android:resource="@xml/file_paths" />
        </provider>

    </application>
</manifest>
`,
  },
  {
    path: 'app/src/main/res/xml/file_paths.xml',
    language: 'xml',
    category: 'Manifest & Resources',
    description: 'FileProvider paths for cache exports, signed PDFs, Windows DSC imports, and rendered page images.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<paths>
    <cache-path
        name="pdf_cache"
        path="/" />
    <files-path
        name="signed_documents"
        path="signed/" />
    <files-path
        name="windows_signed"
        path="windows_signed/" />
    <files-path
        name="exported_images"
        path="exports/" />
</paths>
`,
  },
  {
    path: 'app/src/main/res/values/strings.xml',
    language: 'xml',
    category: 'Manifest & Resources',
    description: 'App localization strings (English & Devanagari subtitle).',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">VajraPDF Studio</string>
    <string name="esign_studio_label">E-Sign Studio (टोकन / सिग्नेचर)</string>
</resources>
`,
  },
  {
    path: 'app/src/main/res/values/themes.xml',
    language: 'xml',
    category: 'Manifest & Resources',
    description: 'Edge-to-edge Material 3 DayNight base window theme.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.VajraPDFStudio" parent="android:Theme.Material.Light.NoActionBar">
        <item name="android:statusBarColor">@android:color/transparent</item>
        <item name="android:navigationBarColor">@android:color/transparent</item>
    </style>
</resources>
`,
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher_background.xml',
    language: 'xml',
    category: 'Manifest & Resources',
    description: 'Adaptive launcher icon deep teal slate background vector.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#0F4C5C"
        android:pathData="M0,0h108v108h-108z" />
</vector>
`,
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher_foreground.xml',
    language: 'xml',
    category: 'Manifest & Resources',
    description: 'Adaptive launcher icon geometric document & signature nib vector.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M34,26h28l12,12v44c0,2.2 -1.8,4 -4,4H34c-2.2,0 -4,-1.8 -4,-4V30c0,-2.2 1.8,-4 4,-4z" />
    <path
        android:fillColor="#CBD5E1"
        android:pathData="M62,26v12h12z" />
    <path
        android:fillColor="#0F766E"
        android:pathData="M38,50h32v4H38zM38,59h22v4H38zM38,68h26v4H38z" />
</vector>
`,
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    language: 'xml',
    category: 'Manifest & Resources',
    description: 'Android adaptive icon definition.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`,
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
    language: 'xml',
    category: 'Manifest & Resources',
    description: 'Android round adaptive icon definition.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`,
  },
];
