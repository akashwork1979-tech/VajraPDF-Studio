import React, { useState } from 'react';
import { Check, Copy, Download, FolderTree, ShieldCheck, Terminal } from 'lucide-react';
import { allAndroidProjectFiles } from '../../androidProject';

interface GitHubBuildGuideProps {
  onDownloadZip: () => void;
  isZipping: boolean;
  onJumpToFile: (path: string) => void;
}

const GITHUB_COMMANDS = `unzip VajraPDF-Studio-Android.zip
cd VajraPDFStudio
git init
git branch -M main
git add .
git commit -m "Initial commit: VajraPDF Studio offline Android PDF & E-Sign app"
git remote add origin https://github.com/<your-username>/vajrapdf-studio-android.git
git push -u origin main`;

const GRADLE_COMMANDS = `# Open in Android Studio Ladybug (2024.2.1+) or build directly via CLI:
./gradlew assembleDebug

# Debug APK output path:
# app/build/outputs/apk/debug/app-debug.apk

# Build minified R8 Release APK (with ProGuard keep rules for PdfBox & BouncyCastle):
./gradlew assembleRelease`;

export const GitHubBuildGuide: React.FC<GitHubBuildGuideProps> = ({
  onDownloadZip,
  isZipping,
  onJumpToFile,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyBlock = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked in restricted sandbox
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold font-display text-slate-900 tracking-tight">
            GitHub Push & Android Studio Build Guide
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Everything required to import, push to GitHub, and compile a signed APK on the first run with zero cloud or API key setup.
          </p>
        </div>
        <button
          type="button"
          onClick={onDownloadZip}
          disabled={isZipping}
          className="px-4 py-2.5 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#0B3B48] transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          <Download className="w-4 h-4" />
          {isZipping ? 'Packaging ZIP...' : `Download Complete ZIP (${allAndroidProjectFiles.length} Files)`}
        </button>
      </div>

      {/* Two-Column Guide Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Step-by-Step Terminal Commands */}
        <div className="lg:col-span-7 space-y-6">
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold font-display text-slate-900 flex items-center gap-2">
                <Terminal className="w-4 h-4 text-[#0F4C5C]" /> 01. Push to GitHub Repository
              </h2>
              <button
                type="button"
                onClick={() => copyBlock('github', GITHUB_COMMANDS)}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
              >
                {copiedId === 'github' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId === 'github' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="p-4 rounded-xl bg-[#0F172A] text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
              {GITHUB_COMMANDS}
            </pre>
          </section>

          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold font-display text-slate-900 flex items-center gap-2">
                <Terminal className="w-4 h-4 text-[#0F4C5C]" /> 02. Compile Debug & Release APK
              </h2>
              <button
                type="button"
                onClick={() => copyBlock('gradle', GRADLE_COMMANDS)}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
              >
                {copiedId === 'gradle' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId === 'gradle' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="p-4 rounded-xl bg-[#0F172A] text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
              {GRADLE_COMMANDS}
            </pre>
          </section>

          {/* Dependency Audit Matrix */}
          <section className="space-y-3">
            <h2 className="text-base font-bold font-display text-slate-900">
              03. Verified Offline Dependency Stack
            </h2>
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Library / SDK</th>
                    <th className="py-2.5 px-4 font-semibold">Version</th>
                    <th className="py-2.5 px-4 font-semibold">Offline Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[
                    ['Compose BOM + Material 3', '2024.12.01', 'Adaptive UI, Gestures, ColorMatrix Night/Sepia'],
                    ['Android PdfRenderer', 'SDK 26–35', 'Hardware-accelerated page & thumbnail rendering'],
                    ['com.tom-roush:pdfbox-android', '2.0.27.0', 'Merge, Split, Compress, AES-256, Text Extraction'],
                    ['org.bouncycastle:bcpkix-jdk18on', '1.79', 'PKCS#12 (.pfx/.p12) CMS/X.509 cryptographic signing'],
                    ['Room + DataStore Preferences', '2.6.1 / 1.1.1', 'Local SQLite Recents, Bookmarks, Signature Vault'],
                    ['Android TextToSpeech', 'Native SDK', 'Offline English & Hindi audio reading with speed control'],
                  ].map(([lib, ver, role]) => (
                    <tr key={lib}>
                      <td className="py-2.5 px-4 font-mono font-medium text-slate-900">{lib}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">{ver}</td>
                      <td className="py-2.5 px-4 text-slate-600">{role}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Right: Compliance Checklist & Project Structure */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-bold font-display text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0F766E]" /> Android 11–15 Compliance Checklist
            </h2>
            <ul className="space-y-3 text-xs text-slate-600">
              <li className="pb-3 border-b border-slate-100">
                <span className="font-semibold text-slate-900 block">Zero Internet Permission</span>
                <code className="font-mono text-[11px]">AndroidManifest.xml</code> omits{' '}
                <code className="font-mono text-[11px]">INTERNET</code>, Firebase, and OAuth completely.
              </li>
              <li className="pb-3 border-b border-slate-100">
                <span className="font-semibold text-slate-900 block">Storage Access Framework (SAF)</span>
                Uses <code className="font-mono text-[11px]">OpenDocument</code>,{' '}
                <code className="font-mono text-[11px]">OpenMultipleDocuments</code>, and{' '}
                <code className="font-mono text-[11px]">CreateDocument</code> with persistable read grants.
              </li>
              <li className="pb-3 border-b border-slate-100">
                <span className="font-semibold text-slate-900 block">FileProvider & META-INF Exclusions</span>
                Configured <code className="font-mono text-[11px]">file_paths.xml</code> plus Gradle{' '}
                <code className="font-mono text-[11px]">META-INF/BCKEY.*</code> exclusions to prevent packaging clashes.
              </li>
              <li>
                <span className="font-semibold text-slate-900 block">ProGuard / R8 Release Ready</span>
                Dedicated keep rules in <code className="font-mono text-[11px]">app/proguard-rules.pro</code> protect PdfBox font tables and BouncyCastle providers.
              </li>
            </ul>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="text-base font-bold font-display text-slate-900 flex items-center gap-2">
              <FolderTree className="w-4 h-4 text-[#0F4C5C]" /> Key Files Inside the Export
            </h2>
            <div className="divide-y divide-slate-100 text-xs">
              {[
                'app/build.gradle.kts',
                'app/src/main/AndroidManifest.xml',
                'app/src/main/java/com/vajrapdf/studio/data/pdf/PdfSignatureEngine.kt',
                'app/src/main/java/com/vajrapdf/studio/data/pdf/PdfToolkitRepository.kt',
                'app/src/main/java/com/vajrapdf/studio/ui/screens/PdfViewerScreen.kt',
                'app/src/main/java/com/vajrapdf/studio/MainActivity.kt',
              ].map((filePath) => (
                <button
                  key={filePath}
                  type="button"
                  onClick={() => onJumpToFile(filePath)}
                  className="w-full py-2.5 text-left font-mono text-[11px] text-[#0F4C5C] hover:underline truncate cursor-pointer"
                >
                  {filePath}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
