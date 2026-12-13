import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Code2,
  Download,
  FileText,
  Home,
  Moon,
  PenTool,
  RotateCcw,
  Share2,
  Sun,
  Wrench,
  X,
} from 'lucide-react';
import {
  INITIAL_PDF_LIBRARY,
  PhoneTab,
  SavedSignatureItem,
  SimulatedPdfDoc,
  formatBytes,
  loadStoredDocs,
  loadStoredSignatures,
  saveStoredDocs,
  saveStoredSignatures,
} from './data/pdfModels';
import { allAndroidProjectFiles, downloadAndroidProjectZip } from './androidProject';
import {
  allWindowsDscProjectFiles,
  downloadWindowsDscProjectZip,
} from './windowsDscProject';
import {
  AndroidPhoneSimulator,
  PendingEditDraft,
} from './components/simulator/AndroidPhoneSimulator';
import { OfflineToolkitLab, ToolkitKey } from './components/toolkit/OfflineToolkitLab';
import { SourceCodeExplorer, SourcePlatform } from './components/source/SourceCodeExplorer';
import { GitHubBuildGuide } from './components/guide/GitHubBuildGuide';
import { WindowsDscStudio } from './components/windows/WindowsDscStudio';

type WorkspaceSection = 'simulator' | 'toolkit' | 'windows-dsc' | 'source' | 'guide';

const SCREEN_ARCHITECTURE_MAP: Record<
  PhoneTab,
  {
    title: string;
    summary: string;
    kotlinFile: string;
    engineFile: string;
    highlights: string[];
  }
> = {
  home: {
    title: 'Home Dashboard, SAF Intake & Multi-Select',
    summary:
      'Opens local PDFs via Android 11–15 Storage Access Framework with zero broad storage permissions, and lets users multi-select recent files to Share or Merge directly.',
    kotlinFile: 'app/src/main/java/com/vajrapdf/studio/ui/screens/HomeScreen.kt',
    engineFile: 'app/src/main/java/com/vajrapdf/studio/data/local/Daos.kt',
    highlights: [
      'Multi-select checkbox mode with Share (ACTION_SEND_MULTIPLE) and Merge',
      'ActivityResultContracts.OpenDocument + takePersistableUriPermission',
      'Reactive Room Flow queries for Recent Files and Bookmarks',
    ],
  },
  viewer: {
    title: '100% Full-Screen Reader, Quick Tools & Feature Bar',
    summary:
      'Dedicated Full-Screen toggle hides every toolbar for 100% reading space. Includes a separate Page No. Go-to-Page dialog, individual Zoom/Night/Search/TTS/Bookmark/Rotate buttons, and an In-Viewer PDF Tools sheet with Custom KB compression.',
    kotlinFile: 'app/src/main/java/com/vajrapdf/studio/ui/screens/PdfViewerScreen.kt',
    engineFile: 'app/src/main/java/com/vajrapdf/studio/data/pdf/PdfToolkitRepository.kt',
    highlights: [
      'One-tap Full-Screen 100% reading mode (tap page or floating button to exit)',
      'Dedicated Page No. dialog + separate Zoom, Night/Sepia, Search, TTS, Rotate & Share buttons',
      'In-Viewer PDF Quick Actions sheet: Split, Merge, Custom KB Compress (100/200/500 KB), Watermark & Share',
      'Instant Rename & Save dialog triggered right after every edit',
    ],
  },
  sign: {
    title: 'E-Sign Studio (टोकन / सिग्नेचर) & PKCS#12 Signing',
    summary:
      'Supports handwritten Compose Canvas signatures, typed calligraphic stamps, transparent gallery PNG seals, and cryptographic PKCS#12 (.pfx/.p12) X.509 signing via BouncyCastle CMS.',
    kotlinFile: 'app/src/main/java/com/vajrapdf/studio/ui/screens/SignatureStudioScreen.kt',
    engineFile: 'app/src/main/java/com/vajrapdf/studio/data/pdf/PdfSignatureEngine.kt',
    highlights: [
      'Local KeyStore("PKCS12") inspection of CN, Issuer, Serial & Expiry',
      'Detached PKCS#7 CMS digital signature saved via saveIncremental()',
      'Instant Rename & Save + Share dialog after placing signature on PDF',
    ],
  },
  tools: {
    title: 'Complete Offline PDF Utility Suite',
    summary:
      'Every PDF manipulation runs inside Dispatchers.IO coroutines using pdfbox-android, including iterative Custom Target KB Compression and automatic Rename & Save staging.',
    kotlinFile: 'app/src/main/java/com/vajrapdf/studio/ui/screens/ToolkitScreen.kt',
    engineFile: 'app/src/main/java/com/vajrapdf/studio/data/pdf/PdfToolkitRepository.kt',
    highlights: [
      'Custom Target KB Compress (e.g. 100 KB / 200 KB / 500 KB) with Before & After size summary',
      'Merge with temp-file memory management & Split range parser (1-5, 8)',
      'Instant Rename & Save + Share modal after every edit operation',
    ],
  },
};

export default function App() {
  const [section, setSection] = useState<WorkspaceSection>('simulator');
  const [docs, setDocs] = useState<SimulatedPdfDoc[]>(() => loadStoredDocs());
  const [activeDocId, setActiveDocId] = useState<string>(() => loadStoredDocs()[0]?.id ?? 'doc-lease-2026');
  const [phoneTab, setPhoneTab] = useState<PhoneTab>('viewer');
  const [phoneDark, setPhoneDark] = useState(false);
  const [savedSignatures, setSavedSignatures] = useState<SavedSignatureItem[]>(() =>
    loadStoredSignatures()
  );
  const [toolkitInitial, setToolkitInitial] = useState<ToolkitKey>('compress');
  const [sourcePlatform, setSourcePlatform] = useState<SourcePlatform>('android');
  const [selectedSourcePath, setSelectedSourcePath] = useState<string>(
    'app/src/main/java/com/vajrapdf/studio/ui/screens/PdfViewerScreen.kt'
  );
  const [isZipping, setIsZipping] = useState(false);
  const [isZippingWindows, setIsZippingWindows] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Global Instant Rename & Save Modal State (mirrors MainActivity.kt PendingEditedPdf)
  const [pendingEdit, setPendingEdit] = useState<PendingEditDraft | null>(null);
  const [renameInput, setRenameInput] = useState('');

  useEffect(() => {
    saveStoredDocs(docs);
  }, [docs]);

  useEffect(() => {
    saveStoredSignatures(savedSignatures);
  }, [savedSignatures]);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleStageEditForRename = (draft: PendingEditDraft) => {
    setPendingEdit(draft);
    setRenameInput(draft.doc.name);
  };

  const handleShareDocs = async (targetDocs: SimulatedPdfDoc[]) => {
    if (targetDocs.length === 0) return;
    const names = targetDocs.map((d) => d.name).join(', ');
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: targetDocs.length === 1 ? targetDocs[0].name : `${targetDocs.length} PDF Documents`,
          text: `Sharing offline PDF(s) from VajraPDF Studio: ${names}`,
        });
        showToast(`Shared ${targetDocs.length} PDF(s): ${names}`);
        return;
      } catch {
        // User cancelled or iframe disallows Web Share API -> clean fallback confirmation
      }
    }
    showToast(
      `Android Share Sheet ready (${targetDocs.length} file${targetDocs.length > 1 ? 's' : ''}): ${names}`
    );
  };

  const finalizePendingEdit = (alsoShare: boolean) => {
    if (!pendingEdit) return;
    const trimmed = renameInput.trim() || pendingEdit.doc.name;
    const finalName = trimmed.toLowerCase().endsWith('.pdf') ? trimmed : `${trimmed}.pdf`;
    const finalizedDoc: SimulatedPdfDoc = {
      ...pendingEdit.doc,
      name: finalName,
      lastOpened: 'Just now',
    };
    setDocs((prev) => [finalizedDoc, ...prev]);
    setActiveDocId(finalizedDoc.id);
    setPendingEdit(null);
    setPhoneTab('viewer');
    setSection('simulator');

    if (alsoShare) {
      handleShareDocs([finalizedDoc]);
    } else {
      showToast(`Saved "${finalName}" (${formatBytes(finalizedDoc.sizeBytes)}) locally.`);
    }
  };

  const handleDownloadZip = async () => {
    setIsZipping(true);
    try {
      const count = await downloadAndroidProjectZip();
      showToast(`Downloaded VajraPDF-Studio-Android.zip (${count} files ready for Android Studio).`);
    } catch {
      showToast('Unable to generate Android ZIP archive in this browser.');
    } finally {
      setIsZipping(false);
    }
  };

  const handleDownloadWindowsZip = async () => {
    setIsZippingWindows(true);
    try {
      const count = await downloadWindowsDscProjectZip();
      showToast(
        `Downloaded UniversalKnowledgeHub-Windows-DSC-Signer.zip (${count} .NET 8 + Inno Setup files).`
      );
    } catch {
      showToast('Unable to generate Windows DSC ZIP archive in this browser.');
    } finally {
      setIsZippingWindows(false);
    }
  };

  const handleImportLocalPdf = (file: File) => {
    const newDoc: SimulatedPdfDoc = {
      id: `doc-local-${Date.now()}`,
      name: file.name,
      sizeBytes: file.size || 245_000,
      lastOpened: 'Just now',
      bookmarks: [],
      signatures: [],
      hasPageNumbers: true,
      outline: [
        { title: 'Imported Document Overview', pageIndex: 0, depth: 0 },
        { title: 'Signatory & Verification Sheet', pageIndex: 1, depth: 0 },
      ],
      pages: [
        {
          id: `local-p1-${Date.now()}`,
          heading: file.name.replace(/\.pdf$/i, ''),
          subheading: `Imported via local file picker · ${(file.size / 1024).toFixed(0)} KB`,
          rotation: 0,
          paragraphs: [
            'This document was opened locally in the interactive browser simulator using a client-side file selector, mirroring Android ActivityResultContracts.OpenDocument.',
            'Test Full Screen mode, separate Page No. jump, Custom KB compression, Night/Sepia filters, search, English/Hindi Text-to-Speech, or E-Sign placement.',
          ],
          hindiParagraph:
            'यह स्थानीय पीडीएफ दस्तावेज़ बिना किसी क्लाउड अपलोड के ऑफ़लाइन खोला गया है। आप इसे फुल स्क्रीन में पढ़ सकते हैं, कंप्रेस कर सकते हैं और डिजिटल हस्ताक्षर जोड़ सकते हैं।',
        },
        {
          id: `local-p2-${Date.now()}`,
          heading: 'Signature & Utility Verification Page',
          subheading: 'Page 2 · Ready for E-Sign, Watermark & PNG Export',
          rotation: 0,
          paragraphs: [
            'Place any drawn ink signature, typed official stamp, transparent PNG seal, or PKCS#12 X.509 cryptographic block anywhere on this canvas.',
          ],
        },
      ],
    };
    setDocs((prev) => [newDoc, ...prev]);
    setActiveDocId(newDoc.id);
    setPhoneTab('viewer');
    showToast(`Opened "${file.name}" locally in Android simulator.`);
  };

  const handleToggleBookmark = (docId: string, pageIndex: number) => {
    setDocs((prev) =>
      prev.map((d) => {
        if (d.id !== docId) return d;
        const exists = d.bookmarks.includes(pageIndex);
        const nextBookmarks = exists
          ? d.bookmarks.filter((p) => p !== pageIndex)
          : [...d.bookmarks, pageIndex].sort((a, b) => a - b);
        showToast(
          exists
            ? `Removed bookmark on Page ${pageIndex + 1}.`
            : `Bookmarked Page ${pageIndex + 1} of ${d.name}.`
        );
        return { ...d, bookmarks: nextBookmarks };
      })
    );
  };

  const handleJumpToSourceFile = (path: string) => {
    setSourcePlatform('android');
    setSelectedSourcePath(path);
    setSection('source');
  };

  const handleJumpToWindowsFile = (path: string) => {
    setSourcePlatform('windows');
    setSelectedSourcePath(path);
    setSection('source');
  };

  const activeArch = SCREEN_ARCHITECTURE_MAP[phoneTab];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setSection('simulator')}
            className="text-lg font-extrabold font-display tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            VajraPDF Studio
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {(
              [
                ['simulator', 'Android App'],
                ['toolkit', 'Toolkit Lab'],
                ['windows-dsc', 'Windows DSC'],
                ['source', 'Source Explorer'],
                ['guide', 'GitHub & Build'],
              ] as const
            ).map(([key, label]) => {
              const active = section === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSection(key)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#0F4C5C] text-slate-950 font-semibold'
                      : 'border-transparent hover:text-slate-950 hover:border-slate-300'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={section === 'windows-dsc' ? handleDownloadWindowsZip : handleDownloadZip}
              disabled={section === 'windows-dsc' ? isZippingWindows : isZipping}
              className="px-4 py-2 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#0B3B48] transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              {section === 'windows-dsc'
                ? isZippingWindows
                  ? 'Packaging...'
                  : 'Download Windows DSC ZIP'
                : isZipping
                  ? 'Packaging...'
                  : 'Download Android ZIP'}
            </button>
          </div>
        </div>

        <div className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium text-slate-600">
          {(
            [
              ['simulator', 'Android App'],
              ['toolkit', 'Toolkit Lab'],
              ['windows-dsc', 'Windows DSC'],
              ['source', 'Source Explorer'],
              ['guide', 'GitHub & Build'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={`whitespace-nowrap shrink-0 pb-0.5 cursor-pointer ${
                section === key ? 'text-[#0F4C5C] font-semibold underline underline-offset-4' : ''
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Workspace Canvas */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-8">
        {section === 'simulator' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 xl:col-span-5 flex flex-col items-center">
              <AndroidPhoneSimulator
                docs={docs}
                activeDocId={activeDocId}
                activeTab={phoneTab}
                darkTheme={phoneDark}
                savedSignatures={savedSignatures}
                onSelectTab={setPhoneTab}
                onSelectDoc={(id) => setActiveDocId(id)}
                onToggleDarkTheme={() => setPhoneDark((v) => !v)}
                onToggleBookmark={handleToggleBookmark}
                onImportLocalPdf={handleImportLocalPdf}
                onSaveSignatureItem={(item) =>
                  setSavedSignatures((prev) => [item, ...prev.slice(0, 9)])
                }
                onStageEditForRename={handleStageEditForRename}
                onShareDocs={handleShareDocs}
                onJumpToToolkitLab={(toolKey) => {
                  if (toolKey) setToolkitInitial(toolKey as ToolkitKey);
                  setSection('toolkit');
                }}
                onNotify={showToast}
              />
            </div>

            <div className="lg:col-span-7 xl:col-span-7 space-y-8 pt-2">
              <div className="space-y-3">
                <p className="text-xs font-medium text-slate-500">
                  Kotlin 2.0 · Jetpack Compose Material 3 · Android 8–15 (API 26–35) · 100% Offline
                </p>
                <h1 className="text-3xl sm:text-4xl font-extrabold font-display tracking-tight text-slate-950 [text-wrap:balance] leading-[1.15]">
                  Native Android PDF Reader, E-Sign Studio & Offline Utility Suite
                </h1>
                <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed max-w-2xl">
                  Test 100% Full-Screen reading, separate Page No. navigation, In-Viewer PDF Tools (Split, Merge, Custom KB Compress, Watermark, Share), Home Multi-Select, and instant Rename & Save after every edit—backed by complete compilable Kotlin code.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-slate-700">
                    Jump Inside Simulator
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPhoneDark((v) => !v)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      {phoneDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                      {phoneDark ? 'Device Light' : 'Device Dark'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDocs(INITIAL_PDF_LIBRARY);
                        setActiveDocId(INITIAL_PDF_LIBRARY[0].id);
                        showToast('Restored default sample PDF library.');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Reset Samples
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      ['home', 'Home & Select', Home],
                      ['viewer', 'Full-Screen Reader', FileText],
                      ['sign', 'E-Sign & PKCS#12', PenTool],
                      ['tools', 'Offline Toolkit', Wrench],
                    ] as const
                  ).map(([key, label, Icon]) => {
                    const active = phoneTab === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPhoneTab(key)}
                        className={`px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#0F4C5C] text-white'
                            : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <p className="text-xs text-slate-500 font-medium">Active Screen Mapping</p>
                    <h2 className="text-lg font-bold font-display text-slate-900">
                      {activeArch.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleJumpToSourceFile(activeArch.kotlinFile)}
                    className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Code2 className="w-3.5 h-3.5" /> View Kotlin Source
                  </button>
                </div>

                <p className="text-sm text-slate-600 leading-relaxed">{activeArch.summary}</p>

                <ul className="space-y-2 text-xs text-slate-700">
                  {activeArch.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="text-[#0F766E] font-bold mt-0.5">·</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-4 text-xs">
                  <button
                    type="button"
                    onClick={() => handleJumpToSourceFile(activeArch.kotlinFile)}
                    className="font-mono text-[#0F4C5C] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {activeArch.kotlinFile.split('/').pop()} <ArrowRight className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleJumpToSourceFile(activeArch.engineFile)}
                    className="font-mono text-[#0F4C5C] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {activeArch.engineFile.split('/').pop()} <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 divide-x divide-slate-200 bg-white border border-slate-200 rounded-2xl">
                <div className="p-4 sm:p-5">
                  <p className="text-2xl font-bold font-display tabular-nums text-slate-900">
                    {allAndroidProjectFiles.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">Compilable Project Files</p>
                </div>
                <div className="p-4 sm:p-5">
                  <p className="text-2xl font-bold font-display tabular-nums text-slate-900">
                    0
                  </p>
                  <p className="text-xs text-slate-500 mt-1">Cloud / Auth Dependencies</p>
                </div>
                <div className="p-4 sm:p-5">
                  <p className="text-2xl font-bold font-display tabular-nums text-slate-900">
                    7
                  </p>
                  <p className="text-xs text-slate-500 mt-1">Offline PDF Utilities</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {section === 'toolkit' && (
          <OfflineToolkitLab
            docs={docs}
            activeDocId={activeDocId}
            initialTool={toolkitInitial}
            onSelectDoc={setActiveDocId}
            onStageEditForRename={handleStageEditForRename}
            onUpdateDoc={(updated) =>
              setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)))
            }
            onOpenInSimulator={(docId) => {
              setActiveDocId(docId);
              setPhoneTab('viewer');
              setSection('simulator');
            }}
            onNotify={showToast}
          />
        )}

        {section === 'windows-dsc' && (
          <WindowsDscStudio
            onDownloadWindowsZip={handleDownloadWindowsZip}
            isZippingWindows={isZippingWindows}
            onJumpToWindowsFile={handleJumpToWindowsFile}
            onJumpToAndroidFile={handleJumpToSourceFile}
          />
        )}

        {section === 'source' && (
          <SourceCodeExplorer
            platform={sourcePlatform}
            onSelectPlatform={setSourcePlatform}
            selectedPath={selectedSourcePath}
            onSelectPath={setSelectedSourcePath}
            onDownloadAndroidZip={handleDownloadZip}
            onDownloadWindowsZip={handleDownloadWindowsZip}
            isZippingAndroid={isZipping}
            isZippingWindows={isZippingWindows}
          />
        )}

        {section === 'guide' && (
          <GitHubBuildGuide
            onDownloadZip={handleDownloadZip}
            isZipping={isZipping}
            onJumpToFile={handleJumpToSourceFile}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Universal Knowledge Hub · VajraPDF Studio (Android Kotlin) + Windows USB DSC Signer (.NET 8)
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setSection('source')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Browse {allAndroidProjectFiles.length + allWindowsDscProjectFiles.length} Source Files
            </button>
            <button
              type="button"
              onClick={handleDownloadWindowsZip}
              className="hover:text-slate-900 font-medium text-[#0F4C5C] cursor-pointer"
            >
              Export Windows DSC ZIP
            </button>
            <button
              type="button"
              onClick={handleDownloadZip}
              className="hover:text-slate-900 font-medium text-[#0F4C5C] cursor-pointer"
            >
              Export Android ZIP
            </button>
          </div>
        </div>
      </footer>

      {/* Global Instant Rename & Save + Share Modal (Triggered After Every Edit) */}
      {pendingEdit && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rename-save-title"
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="rename-save-title" className="text-lg font-bold font-display text-slate-900">
                  Rename & Save PDF
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">{pendingEdit.editSummary}</p>
              </div>
              <button
                type="button"
                onClick={() => setPendingEdit(null)}
                aria-label="Discard edited PDF"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Before & After File Size Readout */}
            {pendingEdit.originalBytes != null && pendingEdit.resultBytes != null ? (
              <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200/80 flex items-center justify-between text-xs">
                <div>
                  <span className="text-slate-500 block text-[11px]">Before → After Size</span>
                  <span className="font-mono font-bold text-[#0F4C5C] tabular-nums">
                    {formatBytes(pendingEdit.originalBytes)} → {formatBytes(pendingEdit.resultBytes)}
                  </span>
                </div>
                <span className="font-mono font-bold text-emerald-700 tabular-nums">
                  {Math.max(
                    0,
                    Math.round(
                      ((pendingEdit.originalBytes - pendingEdit.resultBytes) /
                        pendingEdit.originalBytes) *
                        100
                    )
                  )}
                  % smaller
                </span>
              </div>
            ) : pendingEdit.resultBytes != null ? (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between">
                <span className="text-slate-500">Output File Size</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatBytes(pendingEdit.resultBytes)}
                </span>
              </div>
            ) : null}

            <div>
              <label
                htmlFor="instant-rename-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                New File Name (.pdf)
              </label>
              <input
                id="instant-rename-input"
                type="text"
                value={renameInput}
                onChange={(e) => setRenameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') finalizePendingEdit(false);
                }}
                autoFocus
                className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl outline-none focus:border-[#0F4C5C]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingEdit(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => finalizePendingEdit(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" /> Save
              </button>
              <button
                type="button"
                onClick={() => finalizePendingEdit(true)}
                className="px-4 py-2 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#0B3B48] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5" /> Save & Share
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Non-blocking User Action Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl bg-slate-900 text-white text-xs font-medium shadow-xl border border-slate-700"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
