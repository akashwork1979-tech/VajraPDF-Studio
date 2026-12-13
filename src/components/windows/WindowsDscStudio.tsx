import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Code2,
  Cpu,
  Download,
  FileCheck2,
  HardDriveDownload,
  KeyRound,
  Lock,
  Monitor,
  QrCode,
  ShieldCheck,
  Smartphone,
  Terminal,
  Usb,
  Wifi,
} from 'lucide-react';
import { allWindowsDscProjectFiles } from '../../windowsDscProject';

interface WindowsDscStudioProps {
  onDownloadWindowsZip: () => void;
  isZippingWindows: boolean;
  onJumpToWindowsFile: (path: string) => void;
  onJumpToAndroidFile: (path: string) => void;
}

type DscSubTab = 'architecture' | 'tokens' | 'verification' | 'transfer-testing';

const TOKEN_MIDDLEWARE_MATRIX = [
  {
    vendor: 'ePass2003 (Feitian)',
    dllPath: 'C:\\Windows\\System32\\eps2003csp11.dll',
    capiCng: 'Windows CSP / KSP + PKCS#11',
    policy: 'Verified on Windows only after live C_GetSlotList(WithTokenPresent) succeeds',
  },
  {
    vendor: 'ProxKey (Watchdata / WD)',
    dllPath: 'C:\\Windows\\System32\\SignatureP11.dll / wdpkcs.dll',
    capiCng: 'Windows CSP / KSP + PKCS#11',
    policy: 'Verified on Windows only after live driver & token presence probe succeeds',
  },
  {
    vendor: 'WatchData StarKey / WD',
    dllPath: 'C:\\Windows\\System32\\WDPKCS.dll',
    capiCng: 'Windows CSP + PKCS#11',
    policy: 'Verified on Windows only after live PKCS#11 probe succeeds',
  },
  {
    vendor: 'SafeNet eToken / Thales',
    dllPath: 'C:\\Windows\\System32\\eTPKCS11.dll',
    capiCng: 'SafeNet Authentication Client (64-bit)',
    policy: 'Verified on Windows only after live PKCS#11 probe succeeds',
  },
  {
    vendor: 'mToken CryptoIDA (HyperPKI)',
    dllPath: 'C:\\Windows\\System32\\mtoken_pkcs11.dll',
    capiCng: 'Windows CSP + PKCS#11',
    policy: 'Verified on Windows only after live PKCS#11 probe succeeds',
  },
  {
    vendor: 'Other USB Smart Card / DSC',
    dllPath: 'Browse custom 64-bit vendor PKCS#11 DLL inside Desktop App',
    capiCng: 'Auto-detected via CurrentUser\\My if hardware KSP installed',
    policy: 'Returns explicit DriverMissing / UnsupportedOrUnverified error if probe fails',
  },
];

const FINAL_HARDWARE_TESTS = [
  'USB DSC Token inserted into Windows 10/11 USB port is auto-detected via winscard.dll & WMI.',
  'Certificate Holder Name, Issuer, Serial, Validity, Expiry, Type, Chain & Status render accurately.',
  'PIN Authentication succeeds in hardware; wrong PIN shows error and obeys token retry limit.',
  'Actual PAdES/CMS SHA-256 cryptographic signature is applied (private key never exported).',
  'Signed PDF saves via Save As while Original PDF remains completely unmodified.',
  'Signed PDF opens in Adobe Acrobat Reader and shows valid cryptographic signature.',
  'Tampering with signed PDF immediately reports Invalid / Modified in both apps & Acrobat.',
  'Unsupported token or missing driver clearly displays DriverMissing / Unsupported error.',
];

const CHECKLIST_STORAGE_KEY = 'ukh_windows_dsc_hw_tests_v1';

export const WindowsDscStudio: React.FC<WindowsDscStudioProps> = ({
  onDownloadWindowsZip,
  isZippingWindows,
  onJumpToWindowsFile,
  onJumpToAndroidFile,
}) => {
  const [subTab, setSubTab] = useState<DscSubTab>('architecture');
  const [pageNo, setPageNo] = useState(1);
  const [boxX, setBoxX] = useState(360);
  const [boxY, setBoxY] = useState(64);
  const [boxW, setBoxW] = useState(200);
  const [boxH, setBoxH] = useState(68);
  const [reason, setReason] = useState('Approved and Digitally Signed');
  const [location, setLocation] = useState('India');
  const [tsaUrl, setTsaUrl] = useState('');
  const [checkedTests, setCheckedTests] = useState<boolean[]>(() => {
    try {
      const saved = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === FINAL_HARDWARE_TESTS.length) {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return FINAL_HARDWARE_TESTS.map(() => false);
  });

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checkedTests));
    } catch {
      // ignore
    }
  }, [checkedTests]);

  const toggleTest = (idx: number) => {
    setCheckedTests((prev) => prev.map((v, i) => (i === idx ? !v : v)));
  };

  const completedCount = checkedTests.filter(Boolean).length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-3xl">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0F4C5C]">
            <Monitor className="w-4 h-4" />
            <span>Windows 10 &amp; Windows 11 (x64) · C# / .NET 8 WPF · CAPI/CNG + PKCS#11</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight text-slate-950">
            Windows System USB DSC Digital Signature Module
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Real cryptographic PDF signing executes natively on Windows PC/Laptop using physical USB DSC tokens (hardware private key never exported, zero fake browser signatures). Signed PDFs transfer locally to the Android Universal Knowledge Hub / VajraPDF Studio app via Private Wi-Fi QR, USB cable, or local file sharing.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onDownloadWindowsZip}
            disabled={isZippingWindows}
            className="px-4 py-2.5 rounded-xl bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#0B3B48] transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            {isZippingWindows
              ? 'Packaging Windows ZIP...'
              : `Download Windows DSC ZIP (${allWindowsDscProjectFiles.length} files)`}
          </button>
          <button
            type="button"
            onClick={() =>
              onJumpToWindowsFile(
                'src/UniversalKnowledgeHub.DscSigner/Services/PadesPdfSigningService.cs'
              )
            }
            className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-xs font-semibold hover:bg-slate-100 transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5" /> Inspect C#/.NET 8 Source
          </button>
        </div>
      </div>

      {/* Key Guarantee Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <Usb className="w-4 h-4 text-[#0F4C5C]" /> Real Hardware Token Only
          </div>
          <p className="text-xs text-slate-600">
            Uses Windows CAPI/CNG &amp; PKCS#11 (`C_Sign`). No fake or simulated browser signing.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <KeyRound className="w-4 h-4 text-[#0F4C5C]" /> Zero-Storage PIN Policy
          </div>
          <p className="text-xs text-slate-600">
            PIN verified inside token hardware, zeroized from RAM, never logged, respects retry limits.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <ShieldCheck className="w-4 h-4 text-[#0F4C5C]" /> PAdES / CMS + LTV
          </div>
          <p className="text-xs text-slate-600">
            iText 7 CAdES SHA-256, RFC 3161 TSA, OCSP/CRL revocation, append-mode multi-signatures.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <HardDriveDownload className="w-4 h-4 text-[#0F4C5C]" /> Windows EXE Installer
          </div>
          <p className="text-xs text-slate-600">
            Self-contained `.NET 8` win-x64 publish + Inno Setup 6 `.exe` installer script &amp; manuals.
          </p>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-200">
        {(
          [
            ['architecture', 'Signing Engine & Placement'],
            ['tokens', 'USB Token Drivers & Compatibility'],
            ['verification', 'Standards & Signature Verification'],
            ['transfer-testing', 'Android Transfer, Installer & Final Testing'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSubTab(key)}
            className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === key
                ? 'border-[#0F4C5C] text-slate-950'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: ARCHITECTURE & PLACEMENT BLUEPRINT */}
      {subTab === 'architecture' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold font-display text-slate-900">
                  Windows Desktop Signing Pipeline (C# / .NET 8 WPF)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Every stage runs locally on Windows 10/11 — click any module to inspect the full C# code.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {[
                {
                  step: '01',
                  title: 'Live USB Token Detection (PC/SC + WMI)',
                  desc: 'Listens to Win32_DeviceChangeEvent arrival/removal events and enumerates smart-card readers via winscard.dll.',
                  file: 'src/UniversalKnowledgeHub.DscSigner/Services/UsbTokenWatcherService.cs',
                },
                {
                  step: '02',
                  title: 'CAPI/CNG & PKCS#11 Certificate Discovery',
                  desc: 'Reads Holder Name, Issuer, Serial, Validity, Expiry, Type, Chain & Status from non-exportable hardware tokens.',
                  file: 'src/UniversalKnowledgeHub.DscSigner/Services/CapiCngCertificateService.cs',
                },
                {
                  step: '03',
                  title: 'Hardware-Verified PIN Dialog (Zero Storage)',
                  desc: 'PasswordBox captures short-lived char[], zeroized immediately in finally block; enforces hardware retry warnings.',
                  file: 'src/UniversalKnowledgeHub.DscSigner/Views/PinEntryDialog.xaml.cs',
                },
                {
                  step: '04',
                  title: 'PAdES / CMS SHA-256 PDF Signing + Save As',
                  desc: 'iText 7 SignDetached(CADES) with append mode (multi-signature safe), optional RFC 3161 TSA & OCSP/CRL; preserves original PDF.',
                  file: 'src/UniversalKnowledgeHub.DscSigner/Services/PadesPdfSigningService.cs',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#0F4C5C]">
                        STEP {item.step}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                    </div>
                    <p className="text-xs text-slate-600">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJumpToWindowsFile(item.file)}
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-mono font-semibold text-[#0F4C5C] hover:bg-teal-50 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {item.file.split('/').pop()} <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Coordinate / Signature Box Planner (Honest Planning Tool — No Fake Browser Crypto) */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="text-base font-bold font-display text-slate-900">
                Signature Box Coordinate Planner (A4: 595 × 842 pt)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Preview exact PDF coordinates (`X`, `Y`, `Width`, `Height`) to enter in the Windows Desktop App. Cryptographic signing itself runs only on Windows with your physical USB DSC token.
              </p>
            </div>

            {/* A4 Visual Preview */}
            <div className="relative mx-auto w-[238px] h-[336px] bg-slate-50 border border-slate-300 rounded-lg shadow-inner overflow-hidden">
              <div className="p-4 space-y-2 opacity-35 pointer-events-none select-none">
                <div className="h-2.5 w-32 bg-slate-400 rounded" />
                <div className="h-2 w-full bg-slate-300 rounded" />
                <div className="h-2 w-5/6 bg-slate-300 rounded" />
                <div className="h-2 w-4/6 bg-slate-300 rounded" />
              </div>
              <div
                className="absolute border-2 border-[#0F4C5C] bg-teal-50/90 rounded p-1.5 flex flex-col justify-center overflow-hidden"
                style={{
                  left: `${Math.min(238 - 30, Math.max(0, (boxX / 595) * 238))}px`,
                  bottom: `${Math.min(336 - 24, Math.max(0, (boxY / 842) * 336))}px`,
                  width: `${Math.min(220, Math.max(40, (boxW / 595) * 238))}px`,
                  height: `${Math.min(120, Math.max(24, (boxH / 842) * 336))}px`,
                }}
              >
                <span className="text-[7px] font-bold text-[#0F4C5C] leading-tight truncate">
                  USB DSC Signature Block
                </span>
                <span className="text-[6px] text-slate-600 leading-tight truncate">
                  Reason: {reason}
                </span>
                <span className="text-[6px] text-slate-500 leading-tight truncate">
                  Page {pageNo} · {location}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-slate-600">Page</span>
                <input
                  type="number"
                  min={1}
                  value={pageNo}
                  onChange={(e) => setPageNo(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-slate-600">X (pt)</span>
                <input
                  type="number"
                  min={0}
                  max={520}
                  value={boxX}
                  onChange={(e) => setBoxX(Number(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-slate-600">Y (pt)</span>
                <input
                  type="number"
                  min={0}
                  max={760}
                  value={boxY}
                  onChange={(e) => setBoxY(Number(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-slate-600">Width</span>
                <input
                  type="number"
                  min={100}
                  max={360}
                  value={boxW}
                  onChange={(e) => setBoxW(Number(e.target.value) || 180)}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-slate-600">Height</span>
                <input
                  type="number"
                  min={40}
                  max={150}
                  value={boxH}
                  onChange={(e) => setBoxH(Number(e.target.value) || 64)}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-slate-600">Location</span>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-slate-600">Signature Reason</span>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-slate-600">Optional RFC 3161 TSA URL</span>
                <input
                  type="text"
                  value={tsaUrl}
                  onChange={(e) => setTsaUrl(e.target.value)}
                  placeholder="https://tsa.example.org"
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono text-[11px]"
                />
              </label>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>
                Web browsers cannot directly invoke Windows CAPI/CNG or native PKCS#11 USB DSC token DLLs. Run the compiled <strong>UniversalKnowledgeHub.DscSigner.exe</strong> on Windows 10/11 to execute real hardware token signing.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: USB TOKEN DRIVERS & HONEST COMPATIBILITY MATRIX */}
      {subTab === 'tokens' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold font-display text-slate-900">
                Authorized Windows Token Middleware &amp; Live Compatibility Policy
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Per your strict requirement, no token is marked Supported unless its authorized 64-bit Windows driver loads and passes a live hardware probe (`Pkcs11TokenService.ProbeConnectedTokens`).
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onJumpToWindowsFile(
                    'src/UniversalKnowledgeHub.DscSigner/Services/Pkcs11TokenService.cs'
                  )
                }
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-mono font-semibold text-[#0F4C5C] hover:bg-teal-50 cursor-pointer"
              >
                Pkcs11TokenService.cs
              </button>
              <button
                type="button"
                onClick={() =>
                  onJumpToWindowsFile('docs/TOKEN_DRIVER_AND_COMPATIBILITY_GUIDE.md')
                }
                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
              >
                Open Driver Setup Guide
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">USB DSC Token</th>
                  <th className="py-3 px-4 font-semibold">Authorized 64-bit PKCS#11 DLL</th>
                  <th className="py-3 px-4 font-semibold">Windows Integration</th>
                  <th className="py-3 px-4 font-semibold">Compatibility Verification Rule</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {TOKEN_MIDDLEWARE_MATRIX.map((row) => (
                  <tr key={row.vendor} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-slate-900">{row.vendor}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-700">{row.dllPath}</td>
                    <td className="py-3 px-4 text-slate-700">{row.capiCng}</td>
                    <td className="py-3 px-4 text-slate-600">{row.policy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-[#0F4C5C]" /> Certificate Fields Displayed on Token Insert
              </h3>
              <p className="text-slate-600 leading-relaxed">
                Certificate Holder Name (CN), Issuer Name (CA), Serial Number, Validity Period, Expiry Date, Certificate Type (Class 2 / Class 3 / DGFT), Full Certificate Chain, and live Validation Status (`Valid &amp; Trusted` / `Expired` / `Untrusted`).
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-[#0F4C5C]" /> Hardware PIN Retry &amp; Memory Protection
              </h3>
              <p className="text-slate-600 leading-relaxed">
                Detects `CKR_PIN_INCORRECT`, `CKR_PIN_LOCKED`, `UserPinCountLow`, and `UserPinFinalTry`. Never auto-retries a failed PIN, clears `PasswordBox` immediately, and wipes PIN byte arrays with `CryptographicOperations.ZeroMemory`.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: STANDARDS & VERIFICATION */}
      {subTab === 'verification' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold font-display text-slate-900">
                Cryptographic Standards Implemented
              </h2>
              <button
                type="button"
                onClick={() =>
                  onJumpToWindowsFile(
                    'src/UniversalKnowledgeHub.DscSigner/Services/PadesPdfSigningService.cs'
                  )
                }
                className="text-xs font-mono text-[#0F4C5C] hover:underline cursor-pointer"
              >
                PadesPdfSigningService.cs →
              </button>
            </div>
            <ul className="space-y-2.5 text-xs text-slate-700">
              {[
                'PAdES-compatible CMS/CAdES detached PDF signing (PdfSigner.CryptoStandard.CADES).',
                'SHA-256 cryptographic digest algorithm (DigestAlgorithms.SHA256) with hardware RSA/ECDSA.',
                'Private Key strictly non-exportable — checked via CngExportPolicies.AllowPlaintextExport and PKCS#11 C_Sign.',
                'Incremental append mode (StampingProperties.UseAppendMode) enabling Multiple Signatures on the same PDF.',
                'Optional RFC 3161 Timestamp Authority (TSAClientBouncyCastle) for trusted long-term signing time.',
                'OCSP (OcspClientBouncyCastle) & CRL (CrlClientOnline) embedding for Adobe Acrobat Reader LTV validation.',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold font-display text-slate-900">
                In-App &amp; Adobe Acrobat Verification Outputs
              </h2>
              <button
                type="button"
                onClick={() =>
                  onJumpToWindowsFile(
                    'src/UniversalKnowledgeHub.DscSigner/Services/PdfSignatureVerificationService.cs'
                  )
                }
                className="text-xs font-mono text-[#0F4C5C] hover:underline cursor-pointer"
              >
                PdfSignatureVerificationService.cs →
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {[
                ['Signature Valid / Invalid', 'VerifySignatureIntegrityAndAuthenticity()'],
                ['Signer Name & Serial', 'Leaf X.509 CN & Certificate Serial'],
                ['Certificate Issuer', 'Issuing Certifying Authority (CA)'],
                ['Signing Time', 'RFC 3161 TSA time or signer timestamp'],
                ['Certificate Validity', 'Validity period + Windows X509Chain trust'],
                ['Document Modification', 'SignatureCoversWholeDocument + revision check'],
                ['Timestamp Status', 'VerifyTimestampImprint() cryptographic check'],
                ['Revocation Status', 'Online OCSP / CRL check via X509ChainPolicy'],
              ].map(([title, detail]) => (
                <div key={title} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="font-bold text-slate-900 flex items-center gap-1.5">
                    <FileCheck2 className="w-3.5 h-3.5 text-[#0F4C5C]" /> {title}
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">{detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ANDROID TRANSFER, INSTALLER & 8-POINT HARDWARE TESTING */}
      {subTab === 'transfer-testing' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Android Ecosystem Transfer + Windows EXE Build */}
          <div className="lg:col-span-6 space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold font-display text-slate-900">
                  Windows ↔ Android Local PDF Transfer (Zero Cloud)
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    onJumpToAndroidFile(
                      'app/src/main/java/com/vajrapdf/studio/data/pdf/WindowsDscTransferClient.kt'
                    )
                  }
                  className="text-xs font-mono text-[#0F4C5C] hover:underline cursor-pointer"
                >
                  Android Receiver →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <p className="font-bold text-slate-900 flex items-center gap-1.5">
                    <QrCode className="w-4 h-4 text-[#0F4C5C]" /> QR Local Wi-Fi Transfer
                  </p>
                  <p className="text-slate-600">
                    Windows serves signed PDF over private LAN with 24-byte one-time token + 10-min expiry; Android blocks all public internet hosts.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <p className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Usb className="w-4 h-4 text-[#0F4C5C]" /> USB Cable (MTP) Transfer
                  </p>
                  <p className="text-slate-600">
                    Copy `*_Signed_DSC.pdf` to Android via USB and open cleanly via Android Home -&gt; Win DSC -&gt; File Storage.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <p className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Wifi className="w-4 h-4 text-[#0F4C5C]" /> User-Selected Sharing
                  </p>
                  <p className="text-slate-600">
                    Transfer via Quick Share, Bluetooth, or local SMB share — never auto-uploads PDF or certificates to any server.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <p className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-[#0F4C5C]" /> Android Features Intact
                  </p>
                  <p className="text-slate-600">
                    Android keeps Full-Screen Reader, Split, Merge, Custom KB Compress, TTS, Bookmarks &amp; Rename/Share intact.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-slate-900 text-slate-100 rounded-2xl p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold font-display flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-teal-400" /> Build Windows 10/11 EXE Installer
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    onJumpToWindowsFile('installer/UniversalKnowledgeHub-DSC-Setup.iss')
                  }
                  className="text-xs font-mono text-teal-300 hover:underline cursor-pointer"
                >
                  View Inno Setup .iss →
                </button>
              </div>
              <pre className="text-[11px] font-mono bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 overflow-x-auto leading-relaxed text-slate-200">
{`# 1. Extract UniversalKnowledgeHub-Windows-DSC-Signer.zip on Windows 10/11 (x64)
# 2. Install .NET 8 SDK + Inno Setup 6
# 3. Run in PowerShell:
.\\build-windows-release.ps1

# Output:
#  - Self-contained EXE + DLLs -> .\\publish\\win-x64\\
#  - Windows Setup Installer   -> .\\dist-installer\\UniversalKnowledgeHub-DSC-Signer-Setup-v1.0.0-win-x64.exe`}
              </pre>
            </div>
          </div>

          {/* 8-Point Final Hardware Testing Checklist */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold font-display text-slate-900">
                  Final Hardware USB DSC Testing Checklist
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Track your real Windows 10/11 + physical USB DSC token &amp; Adobe Acrobat verification tests.
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-[#0F4C5C] tabular-nums">
                {completedCount}/{FINAL_HARDWARE_TESTS.length}
              </span>
            </div>

            <div className="space-y-2">
              {FINAL_HARDWARE_TESTS.map((item, idx) => (
                <label
                  key={item}
                  className={`flex items-start gap-3 p-3 rounded-xl border text-xs cursor-pointer transition-colors ${
                    checkedTests[idx]
                      ? 'bg-teal-50/70 border-teal-200 text-slate-900'
                      : 'bg-slate-50/60 border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checkedTests[idx]}
                    onChange={() => toggleTest(idx)}
                    className="mt-0.5 accent-[#0F4C5C] cursor-pointer"
                  />
                  <span>
                    <strong className="font-mono text-[#0F4C5C] mr-1.5">{idx + 1}.</strong>
                    {item}
                  </span>
                </label>
              ))}
            </div>

            <div className="pt-2 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() =>
                  onJumpToWindowsFile('docs/DSC_SIGNING_AND_VERIFICATION_MANUAL.md')
                }
                className="font-semibold text-[#0F4C5C] hover:underline cursor-pointer"
              >
                Read Full User &amp; Verification Manual →
              </button>
              <button
                type="button"
                onClick={() => setCheckedTests(FINAL_HARDWARE_TESTS.map(() => false))}
                className="text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Reset Checklist
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
