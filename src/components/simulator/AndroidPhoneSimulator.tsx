import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpDown,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  FileText,
  FolderOpen,
  Hash,
  Home,
  Image as ImageIcon,
  KeyRound,
  ListTree,
  Lock,
  Maximize,
  Maximize2,
  Merge,
  Minimize,
  Minimize2,
  Moon,
  Move,
  Pause,
  PenTool,
  Play,
  RotateCw,
  Scissors,
  Search,
  Share2,
  ShieldCheck,
  Sliders,
  Square,
  Stamp,
  Sun,
  Upload,
  Volume2,
  Wrench,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  FitMode,
  PhoneTab,
  PlacedSignature,
  ReadingColorMode,
  SavedSignatureItem,
  ScrollAxisMode,
  SimulatedPdfDoc,
  exportSimulatedPageToPng,
  formatBytes,
  parsePageRange,
} from '../../data/pdfModels';
import { SignaturePadCanvas } from './SignaturePadCanvas';
import {
  generatePkcs12BlockDataUrl,
  generateSampleSealPngDataUrl,
  generateTypedStampDataUrl,
} from '../../utils/signatureGenerators';

export interface PendingEditDraft {
  doc: SimulatedPdfDoc;
  editSummary: string;
  originalBytes?: number;
  resultBytes?: number;
  replaceExistingId?: string;
}

interface AndroidPhoneSimulatorProps {
  docs: SimulatedPdfDoc[];
  activeDocId: string;
  activeTab: PhoneTab;
  darkTheme: boolean;
  savedSignatures: SavedSignatureItem[];
  onSelectTab: (tab: PhoneTab) => void;
  onSelectDoc: (docId: string, pageIndex?: number) => void;
  onToggleDarkTheme: () => void;
  onToggleBookmark: (docId: string, pageIndex: number) => void;
  onImportLocalPdf: (file: File) => void;
  onSaveSignatureItem: (item: SavedSignatureItem) => void;
  onStageEditForRename: (draft: PendingEditDraft) => void;
  onShareDocs: (targetDocs: SimulatedPdfDoc[]) => void;
  onJumpToToolkitLab: (toolKey?: string) => void;
  onNotify: (msg: string) => void;
}

export const AndroidPhoneSimulator: React.FC<AndroidPhoneSimulatorProps> = ({
  docs,
  activeDocId,
  activeTab,
  darkTheme,
  savedSignatures,
  onSelectTab,
  onSelectDoc,
  onToggleDarkTheme,
  onToggleBookmark,
  onImportLocalPdf,
  onSaveSignatureItem,
  onStageEditForRename,
  onShareDocs,
  onJumpToToolkitLab,
  onNotify,
}) => {
  const activeDoc = useMemo(
    () => docs.find((d) => d.id === activeDocId) ?? docs[0],
    [docs, activeDocId]
  );

  // Home state + Multi-Select state
  const [homeFilter, setHomeFilter] = useState('');
  const [homeSubTab, setHomeSubTab] = useState<'recent' | 'bookmarks'>('recent');
  const [isMultiSelect, setIsMultiSelect] = useState(false);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);

  // Viewer state
  const [currentPage, setCurrentPage] = useState(0);
  const [zoom, setZoom] = useState(1.0);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [colorMode, setColorMode] = useState<ReadingColorMode>('NORMAL');
  const [scrollAxis, setScrollAxis] = useState<ScrollAxisMode>('VERTICAL');
  const [fitMode, setFitMode] = useState<FitMode>('FIT_WIDTH');
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const [showOutline, setShowOutline] = useState(false);

  // Separate Page No. Go-to-Page dialog
  const [showGoToPage, setShowGoToPage] = useState(false);
  const [goToPageInput, setGoToPageInput] = useState('1');

  // In-Viewer Quick Actions Bottom Sheet
  const [showQuickTools, setShowQuickTools] = useState(false);
  const [quickSplitRange, setQuickSplitRange] = useState('1-2');
  const [quickTargetKb, setQuickTargetKb] = useState('200');
  const [quickMergeIds, setQuickMergeIds] = useState<string[]>([]);
  const [quickWatermark, setQuickWatermark] = useState('CONFIDENTIAL');

  // TTS state
  const [showTts, setShowTts] = useState(false);
  const [ttsLang, setTtsLang] = useState<'en-US' | 'hi-IN'>('en-US');
  const [ttsSpeed, setTtsSpeed] = useState<number>(1.0);
  const [ttsPlaying, setTtsPlaying] = useState(false);

  // Pending draggable signature overlay on Viewer
  const [stagedSig, setStagedSig] = useState<{
    label: string;
    type: PlacedSignature['type'];
    dataUrl: string;
    xPercent: number;
    yPercent: number;
    widthPercent: number;
    certMeta?: PlacedSignature['certMeta'];
  } | null>(null);

  const pageBoxRef = useRef<HTMLDivElement | null>(null);
  const dragOriginRef = useRef<{
    pointerX: number;
    pointerY: number;
    startX: number;
    startY: number;
  } | null>(null);

  // E-Sign Studio state
  const [signSubTab, setSignSubTab] = useState<'draw' | 'type' | 'png' | 'pkcs12'>('draw');
  const [typedName, setTypedName] = useState('A. Sharma');
  const [typedStyle, setTypedStyle] = useState<'cursive' | 'serif' | 'mono' | 'formal'>('cursive');
  const [stampBadge, setStampBadge] = useState<'NONE' | 'VERIFIED' | 'APPROVED' | 'CONFIDENTIAL' | 'PAID'>('VERIFIED');
  const [includeStampDate, setIncludeStampDate] = useState(true);

  // PKCS#12 state
  const [p12FileName, setP12FileName] = useState<string>('akshay_sharma_class3.pfx');
  const [p12Password, setP12Password] = useState<string>('Vajra@2026');
  const [p12Reason, setP12Reason] = useState<string>('Document Approved & Verified');
  const [p12Location, setP12Location] = useState<string>('Bengaluru, IN');
  const [p12Verified, setP12Verified] = useState<{
    cn: string;
    issuer: string;
    serial: string;
    validUntil: string;
  } | null>(null);

  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const pngInputRef = useRef<HTMLInputElement | null>(null);
  const p12InputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (activeDoc && currentPage >= activeDoc.pages.length) {
      setCurrentPage(0);
    }
  }, [activeDoc, currentPage]);

  useEffect(() => {
    if (activeTab !== 'viewer' && isFullScreen) {
      setIsFullScreen(false);
    }
  }, [activeTab, isFullScreen]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !activeDoc) return [];
    const results: { pageIndex: number; text: string }[] = [];
    activeDoc.pages.forEach((p, pageIdx) => {
      const combined = [p.heading, p.subheading ?? '', ...p.paragraphs, p.hindiParagraph ?? ''].join(' ');
      if (combined.toLowerCase().includes(q)) {
        results.push({ pageIndex: pageIdx, text: p.heading });
      }
    });
    return results;
  }, [searchQuery, activeDoc]);

  const jumpSearch = (delta: number) => {
    if (searchMatches.length === 0) return;
    const next = (activeMatchIdx + delta + searchMatches.length) % searchMatches.length;
    setActiveMatchIdx(next);
    setCurrentPage(searchMatches[next].pageIndex);
  };

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setTtsPlaying(false);
  };

  const toggleTtsPlayback = () => {
    if (ttsPlaying) {
      stopSpeech();
      return;
    }
    const page = activeDoc?.pages[currentPage];
    if (!page) return;
    const textToRead =
      ttsLang === 'hi-IN'
        ? page.hindiParagraph ||
          'यह दस्तावेज़ वज्र पीडीएफ स्टूडियो के ऑफ़लाइन ऑडियो रीडर द्वारा पढ़ा जा रहा है।'
        : `${page.heading}. ${page.paragraphs.join(' ')}`;

    setTtsPlaying(true);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(textToRead);
      utterance.lang = ttsLang;
      utterance.rate = ttsSpeed;
      utterance.onend = () => setTtsPlaying(false);
      utterance.onerror = () => setTtsPlaying(false);
      window.speechSynthesis.speak(utterance);
    }
    onNotify(`Reading Page ${currentPage + 1} aloud (${ttsLang === 'hi-IN' ? 'हिन्दी' : 'English'} · ${ttsSpeed}x)`);
  };

  const stageAndOpenViewer = (
    dataUrl: string,
    label: string,
    type: PlacedSignature['type'],
    certMeta?: PlacedSignature['certMeta']
  ) => {
    const sigItem: SavedSignatureItem = {
      id: `sig-${Date.now()}`,
      title: label,
      type,
      dataUrl,
      createdAt: 'Just now',
      certMeta,
    };
    onSaveSignatureItem(sigItem);
    setStagedSig({
      label,
      type,
      dataUrl,
      xPercent: 42,
      yPercent: 68,
      widthPercent: type === 'PKCS12' ? 54 : 38,
      certMeta,
    });
    setIsFullScreen(false);
    onSelectTab('viewer');
    onNotify(`Drag & resize "${label}" on the page, then tap Save Signed PDF.`);
  };

  const handleSigPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stagedSig) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragOriginRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      startX: stagedSig.xPercent,
      startY: stagedSig.yPercent,
    };
  };

  const handleSigPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragOriginRef.current || !pageBoxRef.current || !stagedSig) return;
    const rect = pageBoxRef.current.getBoundingClientRect();
    const dxPct = ((e.clientX - dragOriginRef.current.pointerX) / rect.width) * 100;
    const dyPct = ((e.clientY - dragOriginRef.current.pointerY) / rect.height) * 100;
    setStagedSig({
      ...stagedSig,
      xPercent: Math.max(2, Math.min(96 - stagedSig.widthPercent, dragOriginRef.current.startX + dxPct)),
      yPercent: Math.max(4, Math.min(84, dragOriginRef.current.startY + dyPct)),
    });
  };

  const handleSigPointerUp = () => {
    dragOriginRef.current = null;
  };

  const commitStagedSignature = () => {
    if (!stagedSig || !activeDoc) return;
    const baseName = activeDoc.name.replace(/\.pdf$/i, '');
    const placed: PlacedSignature = {
      id: `placed-${Date.now()}`,
      label: stagedSig.label,
      type: stagedSig.type,
      dataUrl: stagedSig.dataUrl,
      pageIndex: currentPage,
      xPercent: stagedSig.xPercent,
      yPercent: stagedSig.yPercent,
      widthPercent: stagedSig.widthPercent,
      certMeta: stagedSig.certMeta,
    };
    const nextDoc: SimulatedPdfDoc = {
      ...activeDoc,
      id: `doc-signed-${Date.now()}`,
      name: `Signed_${baseName}.pdf`,
      lastOpened: 'Just now',
      isSigned: true,
      signatures: [...activeDoc.signatures, placed],
    };
    setStagedSig(null);
    onStageEditForRename({
      doc: nextDoc,
      editSummary: `Signature "${placed.label}" embedded on Page ${currentPage + 1}`,
      resultBytes: nextDoc.sizeBytes + 24_000,
    });
  };

  // In-Viewer Quick Tool handlers (all open instant Rename & Save dialog)
  const handleQuickRotateCurrentPage = () => {
    if (!activeDoc) return;
    const baseName = activeDoc.name.replace(/\.pdf$/i, '');
    const updatedPages = activeDoc.pages.map((p, idx) =>
      idx === currentPage ? { ...p, rotation: (p.rotation + 90) % 360 } : p
    );
    const nextDoc: SimulatedPdfDoc = {
      ...activeDoc,
      id: `doc-rot-${Date.now()}`,
      name: `${baseName}_rotated.pdf`,
      lastOpened: 'Just now',
      pages: updatedPages,
    };
    onStageEditForRename({
      doc: nextDoc,
      editSummary: `Rotated Page ${currentPage + 1} by 90°`,
      resultBytes: nextDoc.sizeBytes,
    });
  };

  const handleQuickCompressKb = () => {
    if (!activeDoc) return;
    const targetKb = Math.max(25, Math.min(50000, parseInt(quickTargetKb, 10) || 200));
    const targetBytes = targetKb * 1024;
    // Realistic offline compression result close to target KB (never larger than original)
    const compressedBytes =
      activeDoc.sizeBytes <= targetBytes
        ? Math.max(24_000, Math.round(activeDoc.sizeBytes * 0.85))
        : Math.max(24_000, Math.round(targetBytes * 0.96));
    const baseName = activeDoc.name.replace(/\.pdf$/i, '');
    const nextDoc: SimulatedPdfDoc = {
      ...activeDoc,
      id: `doc-kb-${Date.now()}`,
      name: `${baseName}_${targetKb}KB.pdf`,
      sizeBytes: compressedBytes,
      lastOpened: 'Just now',
    };
    setShowQuickTools(false);
    onStageEditForRename({
      doc: nextDoc,
      editSummary: `Compressed to target ~${targetKb} KB`,
      originalBytes: activeDoc.sizeBytes,
      resultBytes: compressedBytes,
    });
  };

  const handleQuickSplit = () => {
    if (!activeDoc) return;
    const indices = parsePageRange(quickSplitRange, activeDoc.pages.length);
    if (indices.length === 0) {
      onNotify(`Enter valid pages between 1 and ${activeDoc.pages.length}.`);
      return;
    }
    const baseName = activeDoc.name.replace(/\.pdf$/i, '');
    const extractedPages = indices.map((idx) => ({
      ...activeDoc.pages[idx],
      id: `qsplit-${Date.now()}-${idx}`,
    }));
    const estSize = Math.max(
      32_000,
      Math.round((activeDoc.sizeBytes * extractedPages.length) / activeDoc.pages.length)
    );
    const nextDoc: SimulatedPdfDoc = {
      ...activeDoc,
      id: `doc-qsplit-${Date.now()}`,
      name: `${baseName}_pages_${quickSplitRange.replace(/\s+/g, '')}.pdf`,
      sizeBytes: estSize,
      lastOpened: 'Just now',
      pages: extractedPages,
      outline: extractedPages.map((p, i) => ({ title: p.heading, pageIndex: i, depth: 0 })),
      bookmarks: [],
      signatures: [],
    };
    setShowQuickTools(false);
    onStageEditForRename({
      doc: nextDoc,
      editSummary: `Extracted ${extractedPages.length} page(s) (${quickSplitRange})`,
      resultBytes: estSize,
    });
  };

  const handleQuickMergeInViewer = () => {
    if (!activeDoc || quickMergeIds.length === 0) {
      onNotify('Select at least one additional PDF to merge.');
      return;
    }
    const partnerDocs = quickMergeIds
      .map((id) => docs.find((d) => d.id === id))
      .filter((d): d is SimulatedPdfDoc => Boolean(d));
    const bundle = [activeDoc, ...partnerDocs];
    const mergedPages = bundle.flatMap((d, dIdx) =>
      d.pages.map((p, pIdx) => ({ ...p, id: `qmerge-${Date.now()}-${dIdx}-${pIdx}` }))
    );
    const totalSize = bundle.reduce((sum, d) => sum + d.sizeBytes, 0);
    const baseName = activeDoc.name.replace(/\.pdf$/i, '');
    const nextDoc: SimulatedPdfDoc = {
      id: `doc-qmerge-${Date.now()}`,
      name: `Merged_${baseName}.pdf`,
      sizeBytes: totalSize,
      lastOpened: 'Just now',
      pages: mergedPages,
      outline: bundle.map((d, i) => ({
        title: d.name,
        pageIndex: bundle.slice(0, i).reduce((acc, prev) => acc + prev.pages.length, 0),
        depth: 0,
      })),
      bookmarks: [],
      signatures: [],
      hasPageNumbers: true,
    };
    setQuickMergeIds([]);
    setShowQuickTools(false);
    onStageEditForRename({
      doc: nextDoc,
      editSummary: `Merged ${bundle.length} PDFs (${mergedPages.length} pages total)`,
      resultBytes: totalSize,
    });
  };

  const handleQuickWatermark = () => {
    if (!activeDoc || !quickWatermark.trim()) return;
    const baseName = activeDoc.name.replace(/\.pdf$/i, '');
    const nextDoc: SimulatedPdfDoc = {
      ...activeDoc,
      id: `doc-qwm-${Date.now()}`,
      name: `${baseName}_stamped.pdf`,
      lastOpened: 'Just now',
      watermarkText: quickWatermark.trim(),
      watermarkOpacity: 0.24,
      hasPageNumbers: true,
    };
    setShowQuickTools(false);
    onStageEditForRename({
      doc: nextDoc,
      editSummary: `Applied "${quickWatermark.trim()}" watermark & page numbers`,
      resultBytes: nextDoc.sizeBytes,
    });
  };

  // Home Multi-Select Merge
  const handleHomeMultiMerge = () => {
    const selected = selectedDocIds
      .map((id) => docs.find((d) => d.id === id))
      .filter((d): d is SimulatedPdfDoc => Boolean(d));
    if (selected.length < 2) {
      onNotify('Select at least 2 PDFs to merge.');
      return;
    }
    const mergedPages = selected.flatMap((d, dIdx) =>
      d.pages.map((p, pIdx) => ({ ...p, id: `hm-${Date.now()}-${dIdx}-${pIdx}` }))
    );
    const totalSize = selected.reduce((sum, d) => sum + d.sizeBytes, 0);
    const nextDoc: SimulatedPdfDoc = {
      id: `doc-hmerge-${Date.now()}`,
      name: `Merged_${selected.length}_Files.pdf`,
      sizeBytes: totalSize,
      lastOpened: 'Just now',
      pages: mergedPages,
      outline: selected.map((d, i) => ({
        title: d.name,
        pageIndex: selected.slice(0, i).reduce((acc, prev) => acc + prev.pages.length, 0),
        depth: 0,
      })),
      bookmarks: [],
      signatures: [],
      hasPageNumbers: true,
    };
    setSelectedDocIds([]);
    setIsMultiSelect(false);
    onStageEditForRename({
      doc: nextDoc,
      editSummary: `Merged ${selected.length} selected files (${mergedPages.length} pages)`,
      resultBytes: totalSize,
    });
  };

  const renderHighlightedText = (text: string) => {
    const q = searchQuery.trim();
    if (!q) return text;
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
    return parts.map((part, idx) =>
      part.toLowerCase() === q.toLowerCase() ? (
        <mark key={idx} className="bg-amber-300 text-slate-950 rounded px-0.5">
          {part}
        </mark>
      ) : (
        <React.Fragment key={idx}>{part}</React.Fragment>
      )
    );
  };

  const allBookmarks = useMemo(() => {
    const list: { doc: SimulatedPdfDoc; pageIndex: number }[] = [];
    docs.forEach((doc) => {
      doc.bookmarks.forEach((pageIdx) => {
        if (pageIdx < doc.pages.length) {
          list.push({ doc, pageIndex: pageIdx });
        }
      });
    });
    return list;
  }, [docs]);

  const currentPageObj = activeDoc?.pages[currentPage];
  const isCurrentBookmarked = activeDoc?.bookmarks.includes(currentPage) ?? false;

  const surfaceBg = darkTheme ? 'bg-[#101518] text-slate-100' : 'bg-[#F7F9FA] text-slate-900';
  const cardBg = darkTheme ? 'bg-[#192126] border-slate-800' : 'bg-white border-slate-200/80';
  const mutedText = darkTheme ? 'text-slate-400' : 'text-slate-500';
  const hideChrome = isFullScreen && activeTab === 'viewer';

  return (
    <div className="flex flex-col items-center">
      {/* Hidden Real File Pickers */}
      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImportLocalPdf(file);
          e.target.value = '';
        }}
      />
      <input
        ref={pngInputRef}
        type="file"
        accept="image/png,image/jpeg"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              stageAndOpenViewer(reader.result, file.name, 'IMAGE');
            }
          };
          reader.readAsDataURL(file);
          e.target.value = '';
        }}
      />
      <input
        ref={p12InputRef}
        type="file"
        accept=".pfx,.p12"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            setP12FileName(file.name);
            setP12Verified(null);
            onNotify(`Loaded local certificate container: ${file.name}`);
          }
          e.target.value = '';
        }}
      />

      {/* Realistic Pixel / Android 15 Hardware Frame */}
      <div className="w-full max-w-[396px] rounded-[42px] bg-[#181C20] p-[11px] shadow-[0_24px_60px_-18px_rgba(15,23,42,0.35)] ring-1 ring-slate-700/60">
        <div
          className={`relative flex flex-col h-[760px] w-full rounded-[32px] overflow-hidden ${surfaceBg} transition-colors duration-200`}
        >
          {/* Android 15 Status Bar (Hidden during 100% Full-Screen Reading) */}
          {!hideChrome && (
            <div
              className={`flex items-center justify-between px-6 pt-3 pb-2 text-[11px] font-medium select-none shrink-0 ${
                darkTheme ? 'bg-[#101518] text-slate-200' : 'bg-[#F7F9FA] text-slate-800'
              }`}
            >
              <span className="tabular-nums font-semibold">10:35</span>
              <div className="w-3.5 h-3.5 rounded-full bg-[#090B0D] ring-1 ring-slate-700/50" />
              <div className="flex items-center gap-1.5 text-[10px] font-mono">
                <span>OFFLINE</span>
                <span>94%</span>
              </div>
            </div>
          )}

          {/* SCREEN 1: HOME DASHBOARD + MULTI-SELECT SHARE / MERGE */}
          {activeTab === 'home' && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex items-center justify-between px-4 py-2.5 shrink-0">
                <div>
                  <h2 className="text-base font-bold font-display tracking-tight">
                    {isMultiSelect ? `${selectedDocIds.length} Selected` : 'VajraPDF Studio'}
                  </h2>
                  <p className={`text-[11px] ${mutedText}`}>
                    {isMultiSelect ? 'Choose PDFs to Share or Merge' : 'Offline Storage · Android 15 SAF'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (isMultiSelect) {
                        setIsMultiSelect(false);
                        setSelectedDocIds([]);
                      } else {
                        setIsMultiSelect(true);
                        setHomeSubTab('recent');
                      }
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isMultiSelect
                        ? 'bg-slate-900 text-white dark:bg-slate-700'
                        : darkTheme
                          ? 'bg-slate-800 text-teal-300'
                          : 'bg-teal-50 text-[#0F4C5C]'
                    }`}
                  >
                    {isMultiSelect ? 'Done' : 'Select'}
                  </button>
                  {!isMultiSelect && (
                    <button
                      type="button"
                      onClick={onToggleDarkTheme}
                      aria-label="Toggle phone dark theme"
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                        darkTheme ? 'bg-slate-800 text-amber-300' : 'bg-slate-200/70 text-slate-700'
                      }`}
                    >
                      {darkTheme ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                    </button>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto studio-scroll px-4 pb-16 space-y-3.5">
                {/* Multi-Select Action Bar */}
                {isMultiSelect && (
                  <div
                    className={`p-2.5 rounded-2xl border flex items-center gap-2 ${
                      darkTheme
                        ? 'bg-teal-950/60 border-teal-800'
                        : 'bg-[#CDEEF6]/70 border-teal-200'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={selectedDocIds.length === 0}
                      onClick={() => {
                        const targets = docs.filter((d) => selectedDocIds.includes(d.id));
                        onShareDocs(targets);
                      }}
                      className="flex-1 py-2 rounded-xl bg-white dark:bg-slate-900 text-[#0F4C5C] dark:text-teal-200 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" /> Share ({selectedDocIds.length})
                    </button>
                    <button
                      type="button"
                      disabled={selectedDocIds.length < 2}
                      onClick={handleHomeMultiMerge}
                      className="flex-1 py-2 rounded-xl bg-[#0F4C5C] text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
                    >
                      <Merge className="w-3.5 h-3.5" /> Merge ({selectedDocIds.length})
                    </button>
                  </div>
                )}

                {/* Search Recents */}
                <div className={`flex items-center gap-2 px-3 py-2.5 rounded-2xl border ${cardBg}`}>
                  <Search className={`w-4 h-4 shrink-0 ${mutedText}`} />
                  <input
                    type="text"
                    value={homeFilter}
                    onChange={(e) => setHomeFilter(e.target.value)}
                    placeholder="Filter local PDFs..."
                    className="w-full bg-transparent text-xs outline-none"
                  />
                  {homeFilter && (
                    <button type="button" onClick={() => setHomeFilter('')} className="cursor-pointer">
                      <X className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                  )}
                </div>

                {/* Quick Utility Tiles */}
                {!isMultiSelect && (
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { label: 'Open PDF', icon: FolderOpen, onClick: () => pdfInputRef.current?.click() },
                      { label: 'E-Sign', icon: PenTool, onClick: () => onSelectTab('sign') },
                      { label: 'Merge', icon: Merge, onClick: () => onJumpToToolkitLab('merge') },
                      { label: 'Split', icon: Scissors, onClick: () => onJumpToToolkitLab('split') },
                    ].map((tile) => {
                      const Icon = tile.icon;
                      return (
                        <button
                          key={tile.label}
                          type="button"
                          onClick={tile.onClick}
                          className={`flex flex-col items-center justify-center gap-1.5 py-3 px-1 rounded-2xl border transition-colors cursor-pointer ${
                            darkTheme
                              ? 'bg-[#192126] border-slate-800 hover:bg-slate-800'
                              : 'bg-white border-slate-200/80 hover:bg-teal-50/50'
                          }`}
                        >
                          <Icon className="w-4 h-4 text-[#0F766E]" />
                          <span className="text-[11px] font-medium whitespace-nowrap">{tile.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Segmented Switch: Recents / Bookmarks */}
                <div
                  className={`grid grid-cols-2 p-1 rounded-xl ${
                    darkTheme ? 'bg-[#192126]' : 'bg-slate-200/70'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setHomeSubTab('recent')}
                    className={`py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      homeSubTab === 'recent'
                        ? darkTheme
                          ? 'bg-[#0F4C5C] text-white'
                          : 'bg-white text-slate-900 shadow-xs'
                        : mutedText
                    }`}
                  >
                    Recent ({docs.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setHomeSubTab('bookmarks')}
                    className={`py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      homeSubTab === 'bookmarks'
                        ? darkTheme
                          ? 'bg-[#0F4C5C] text-white'
                          : 'bg-white text-slate-900 shadow-xs'
                        : mutedText
                    }`}
                  >
                    Bookmarks ({allBookmarks.length})
                  </button>
                </div>

                {/* File / Bookmark List */}
                {homeSubTab === 'recent' ? (
                  <div className="divide-y divide-slate-200/60 dark:divide-slate-800">
                    {docs
                      .filter((d) =>
                        d.name.toLowerCase().includes(homeFilter.trim().toLowerCase())
                      )
                      .map((doc) => {
                        const checked = selectedDocIds.includes(doc.id);
                        return (
                          <button
                            key={doc.id}
                            type="button"
                            onClick={() => {
                              if (isMultiSelect) {
                                setSelectedDocIds((prev) =>
                                  prev.includes(doc.id)
                                    ? prev.filter((id) => id !== doc.id)
                                    : [...prev, doc.id]
                                );
                              } else {
                                onSelectDoc(doc.id, 0);
                                setCurrentPage(0);
                                onSelectTab('viewer');
                              }
                            }}
                            className="w-full flex items-center gap-3 py-3 text-left transition-opacity hover:opacity-85 cursor-pointer"
                          >
                            {isMultiSelect ? (
                              <div className="w-6 flex items-center justify-center shrink-0">
                                {checked ? (
                                  <CheckSquare className="w-5 h-5 text-[#0F4C5C] dark:text-teal-300" />
                                ) : (
                                  <Square className="w-5 h-5 text-slate-400" />
                                )}
                              </div>
                            ) : (
                              <div
                                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                  darkTheme ? 'bg-teal-950 text-teal-300' : 'bg-teal-50 text-[#0F4C5C]'
                                }`}
                              >
                                {doc.isSigned ? (
                                  <FileCheck2 className="w-5 h-5" />
                                ) : (
                                  <FileText className="w-5 h-5" />
                                )}
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold truncate">{doc.name}</p>
                              <p className={`text-[11px] tabular-nums ${mutedText}`}>
                                {doc.pages.length} pages · {formatBytes(doc.sizeBytes)}
                                {doc.isSigned ? ' · Signed' : ''}
                                {doc.isPasswordProtected ? ' · AES-256' : ''}
                              </p>
                            </div>
                            {!isMultiSelect && <ChevronRight className={`w-4 h-4 shrink-0 ${mutedText}`} />}
                          </button>
                        );
                      })}
                  </div>
                ) : allBookmarks.length === 0 ? (
                  <p className={`text-xs text-center py-8 ${mutedText}`}>
                    No bookmarks yet. Tap Bookmark inside any PDF.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200/60 dark:divide-slate-800">
                    {allBookmarks.map((bm) => (
                      <button
                        key={`${bm.doc.id}-${bm.pageIndex}`}
                        type="button"
                        onClick={() => {
                          onSelectDoc(bm.doc.id, bm.pageIndex);
                          setCurrentPage(bm.pageIndex);
                          onSelectTab('viewer');
                        }}
                        className="w-full flex items-center gap-3 py-3 text-left cursor-pointer"
                      >
                        <BookmarkCheck className="w-4 h-4 text-[#0F766E] shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold truncate">{bm.doc.name}</p>
                          <p className={`text-[11px] ${mutedText}`}>
                            Page {bm.pageIndex + 1} · {bm.doc.pages[bm.pageIndex]?.heading}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {!isMultiSelect && (
                <button
                  type="button"
                  onClick={() => pdfInputRef.current?.click()}
                  className="absolute bottom-[74px] right-4 px-4 py-2.5 rounded-2xl bg-[#0F4C5C] text-white text-xs font-semibold shadow-lg flex items-center gap-2 hover:bg-[#0B3B48] transition-colors cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4" />
                  Open PDF
                </button>
              )}
            </div>
          )}

          {/* SCREEN 2: FULL-SCREEN READY PDF VIEWER WITH DEDICATED FEATURE BUTTONS & QUICK TOOLS */}
          {activeTab === 'viewer' && activeDoc && currentPageObj && (
            <div className="flex-1 flex flex-col min-h-0 relative">
              {/* Viewer Top App Bar (Hidden in Full Screen) */}
              {!isFullScreen && (
                <div
                  className={`flex items-center justify-between gap-1 px-2.5 py-2 border-b shrink-0 ${
                    darkTheme ? 'border-slate-800 bg-[#151C20]' : 'border-slate-200 bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTab('home')}
                    aria-label="Back to Home"
                    className="p-1.5 rounded-lg hover:bg-slate-200/50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-semibold truncate flex-1">{activeDoc.name}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsFullScreen(true)}
                      title="Full Screen 100%"
                      className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Maximize className="w-3 h-3 text-[#0F4C5C] dark:text-teal-300" />
                      Full
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowQuickTools(true)}
                      title="In-Viewer PDF Quick Tools"
                      className="px-2 py-1 rounded-lg bg-[#0F4C5C] text-white text-[10px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Wrench className="w-3 h-3" />
                      Tools
                    </button>
                    <button
                      type="button"
                      onClick={() => onShareDocs([activeDoc])}
                      aria-label="Share PDF"
                      className="p-1.5 rounded-lg hover:bg-slate-200/50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Separate Individual Feature Buttons Strip (Hidden in Full Screen) */}
              {!isFullScreen && (
                <div
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 border-b overflow-x-auto studio-scroll shrink-0 text-[10.5px] font-semibold ${
                    darkTheme ? 'bg-[#101518] border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  {/* Separate Page No. Button */}
                  <button
                    type="button"
                    onClick={() => {
                      setGoToPageInput(String(currentPage + 1));
                      setShowGoToPage(true);
                    }}
                    className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer text-[#0F4C5C] dark:text-teal-200 tabular-nums"
                  >
                    <Hash className="w-3 h-3" />
                    Page {currentPage + 1}/{activeDoc.pages.length}
                  </button>

                  {/* Dedicated Full Screen Button */}
                  <button
                    type="button"
                    onClick={() => setIsFullScreen(true)}
                    className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Maximize className="w-3 h-3" />
                    Full Screen
                  </button>

                  {/* Zoom Out / Value / Zoom In */}
                  <div className="flex items-center rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.max(1.0, Number((z - 0.5).toFixed(1))))}
                      className="px-1.5 py-1 cursor-pointer"
                      aria-label="Zoom out"
                    >
                      <ZoomOut className="w-3 h-3" />
                    </button>
                    <span className="font-mono tabular-nums px-1 text-[10px]">{zoom.toFixed(1)}x</span>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(5.0, Number((z + 0.5).toFixed(1))))}
                      className="px-1.5 py-1 cursor-pointer"
                      aria-label="Zoom in"
                    >
                      <ZoomIn className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Night / Sepia Mode Button */}
                  <button
                    type="button"
                    onClick={() =>
                      setColorMode((m) =>
                        m === 'NORMAL' ? 'NIGHT' : m === 'NIGHT' ? 'SEPIA' : 'NORMAL'
                      )
                    }
                    className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Moon className="w-3 h-3" />
                    {colorMode === 'NORMAL' ? 'Day' : colorMode === 'NIGHT' ? 'Night' : 'Sepia'}
                  </button>

                  {/* Search Button */}
                  <button
                    type="button"
                    onClick={() => setShowSearch((v) => !v)}
                    className={`px-2 py-1 rounded-lg border flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                      showSearch
                        ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Search className="w-3 h-3" />
                    Search
                  </button>

                  {/* TTS Audio Reader Button */}
                  <button
                    type="button"
                    onClick={() => setShowTts((v) => !v)}
                    className={`px-2 py-1 rounded-lg border flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                      showTts || ttsPlaying
                        ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Volume2 className="w-3 h-3" />
                    TTS
                  </button>

                  {/* Bookmark Button */}
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(activeDoc.id, currentPage)}
                    className={`px-2 py-1 rounded-lg border flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                      isCurrentBookmarked
                        ? 'bg-teal-50 text-[#0F4C5C] border-teal-400 dark:bg-teal-950 dark:text-teal-200'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {isCurrentBookmarked ? (
                      <BookmarkCheck className="w-3 h-3" />
                    ) : (
                      <Bookmark className="w-3 h-3" />
                    )}
                    Bookmark
                  </button>

                  {/* Instant Rotate Button */}
                  <button
                    type="button"
                    onClick={handleQuickRotateCurrentPage}
                    className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCw className="w-3 h-3" />
                    Rotate
                  </button>

                  {/* Fit Width / Page */}
                  <button
                    type="button"
                    onClick={() => setFitMode((m) => (m === 'FIT_WIDTH' ? 'FIT_PAGE' : 'FIT_WIDTH'))}
                    className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {fitMode === 'FIT_WIDTH' ? (
                      <Maximize2 className="w-3 h-3" />
                    ) : (
                      <Minimize2 className="w-3 h-3" />
                    )}
                    {fitMode === 'FIT_WIDTH' ? 'Width' : 'Page'}
                  </button>

                  {/* TOC Outline */}
                  <button
                    type="button"
                    onClick={() => setShowOutline(true)}
                    className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ListTree className="w-3 h-3" />
                    TOC
                  </button>
                </div>
              )}

              {/* Full-Text Search Bar */}
              {!isFullScreen && showSearch && (
                <div
                  className={`flex items-center gap-1.5 px-3 py-1.5 border-b text-xs shrink-0 ${
                    darkTheme ? 'bg-[#172026] border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setActiveMatchIdx(0);
                    }}
                    placeholder="Find word (e.g. rent, offline, digital)..."
                    className="flex-1 bg-transparent outline-none text-xs"
                  />
                  {searchMatches.length > 0 && (
                    <span className="text-[11px] font-mono tabular-nums text-[#0F766E]">
                      {activeMatchIdx + 1}/{searchMatches.length}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => jumpSearch(-1)}
                    className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                    aria-label="Previous match"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => jumpSearch(1)}
                    className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                    aria-label="Next match"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setShowSearch(false);
                    }}
                    className="p-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* TTS Audio Reader Bar */}
              {!isFullScreen && showTts && (
                <div
                  className={`flex items-center justify-between gap-1.5 px-3 py-2 border-b text-[11px] shrink-0 ${
                    darkTheme ? 'bg-[#12252A] border-slate-800' : 'bg-teal-50/70 border-teal-200/70'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={toggleTtsPlayback}
                      className="w-7 h-7 rounded-full bg-[#0F4C5C] text-white flex items-center justify-center cursor-pointer"
                      aria-label={ttsPlaying ? 'Pause audio reader' : 'Play audio reader'}
                    >
                      {ttsPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={stopSpeech}
                      className="w-7 h-7 rounded-full bg-slate-200/80 dark:bg-slate-800 flex items-center justify-center cursor-pointer"
                      aria-label="Stop audio reader"
                    >
                      <Square className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        stopSpeech();
                        setTtsLang('en-US');
                      }}
                      className={`px-2 py-1 rounded-md font-medium cursor-pointer ${
                        ttsLang === 'en-US'
                          ? 'bg-[#0F4C5C] text-white'
                          : 'bg-white/70 dark:bg-slate-800'
                      }`}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stopSpeech();
                        setTtsLang('hi-IN');
                      }}
                      className={`px-2 py-1 rounded-md font-medium cursor-pointer ${
                        ttsLang === 'hi-IN'
                          ? 'bg-[#0F4C5C] text-white'
                          : 'bg-white/70 dark:bg-slate-800'
                      }`}
                    >
                      हिन्दी
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const speeds = [0.75, 1.0, 1.25, 1.5];
                      const next = speeds[(speeds.indexOf(ttsSpeed) + 1) % speeds.length];
                      setTtsSpeed(next);
                    }}
                    className="px-2 py-1 rounded-md font-mono tabular-nums bg-white/80 dark:bg-slate-800 font-semibold cursor-pointer"
                  >
                    {ttsSpeed}x
                  </button>
                </div>
              )}

              {/* 100% Full-Screen Capable PDF Document Render Canvas */}
              <div
                onClick={() => {
                  if (isFullScreen) setIsFullScreen(false);
                }}
                onDoubleClick={() => setZoom((z) => (z > 1.2 ? 1.0 : 2.0))}
                className={`flex-1 overflow-auto studio-scroll relative ${
                  isFullScreen ? 'p-1.5' : 'p-3'
                } ${
                  colorMode === 'NIGHT'
                    ? 'bg-[#080B0D]'
                    : darkTheme
                      ? 'bg-[#0C1013]'
                      : 'bg-[#DCE2E7]'
                }`}
              >
                <div
                  className={`mx-auto transition-transform duration-150 origin-top ${
                    fitMode === 'FIT_PAGE' && !isFullScreen ? 'max-w-[270px]' : 'w-full'
                  }`}
                  style={{
                    transform: `scale(${zoom}) rotate(${currentPageObj.rotation}deg)`,
                  }}
                >
                  <div
                    ref={pageBoxRef}
                    className={`relative bg-white text-slate-900 rounded-md shadow-md border border-slate-300/70 p-4 select-text overflow-hidden ${
                      isFullScreen ? 'min-h-[736px]' : 'min-h-[430px]'
                    } ${
                      colorMode === 'NIGHT'
                        ? 'pdf-night-invert'
                        : colorMode === 'SEPIA'
                          ? 'pdf-sepia-filter'
                          : ''
                    }`}
                  >
                    <div className="border-t-2 border-[#0F4C5C] pt-2.5 mb-3">
                      <h3 className="text-[14px] font-bold font-display text-slate-900 leading-snug">
                        {renderHighlightedText(currentPageObj.heading)}
                      </h3>
                      {currentPageObj.subheading && (
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          {renderHighlightedText(currentPageObj.subheading)}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2.5 text-[10.5px] leading-relaxed text-slate-700">
                      {currentPageObj.paragraphs.map((p, idx) => (
                        <p key={idx}>{renderHighlightedText(p)}</p>
                      ))}
                      {currentPageObj.hindiParagraph && (
                        <p className="pt-1 text-[#0F4C5C] font-medium leading-relaxed">
                          {renderHighlightedText(currentPageObj.hindiParagraph)}
                        </p>
                      )}
                    </div>

                    {currentPageObj.tableRows && currentPageObj.tableRows.length > 0 && (
                      <div className="mt-3.5 border border-slate-200 rounded overflow-hidden text-[10px]">
                        {currentPageObj.tableRows.map((row, idx) => (
                          <div
                            key={idx}
                            className={`flex items-center justify-between px-2.5 py-1.5 ${
                              idx % 2 === 0 ? 'bg-slate-50' : 'bg-white'
                            }`}
                          >
                            <span className="text-slate-500">{row.label}</span>
                            <span className="font-mono font-semibold text-slate-900 tabular-nums">
                              {row.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {activeDoc.watermarkText && (
                      <div
                        className="pointer-events-none absolute inset-0 flex items-center justify-center"
                        style={{ opacity: activeDoc.watermarkOpacity ?? 0.22 }}
                      >
                        <span className="text-2xl font-extrabold tracking-widest text-red-700 -rotate-35 select-none">
                          {activeDoc.watermarkText}
                        </span>
                      </div>
                    )}

                    {activeDoc.signatures
                      .filter((s) => s.pageIndex === currentPage)
                      .map((sig) => (
                        <div
                          key={sig.id}
                          className="absolute pointer-events-none"
                          style={{
                            left: `${sig.xPercent}%`,
                            top: `${sig.yPercent}%`,
                            width: `${sig.widthPercent}%`,
                          }}
                        >
                          <img
                            src={sig.dataUrl}
                            alt={sig.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-auto object-contain"
                          />
                        </div>
                      ))}

                    {stagedSig && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        onPointerDown={handleSigPointerDown}
                        onPointerMove={handleSigPointerMove}
                        onPointerUp={handleSigPointerUp}
                        className="absolute z-20 border-2 border-dashed border-[#0F766E] bg-white/85 rounded-md p-1 cursor-grab active:cursor-grabbing shadow-md touch-none"
                        style={{
                          left: `${stagedSig.xPercent}%`,
                          top: `${stagedSig.yPercent}%`,
                          width: `${stagedSig.widthPercent}%`,
                        }}
                      >
                        <div className="flex items-center justify-between text-[8px] font-mono text-[#0F4C5C] mb-0.5 px-0.5">
                          <span className="flex items-center gap-0.5">
                            <Move className="w-2.5 h-2.5" /> Drag
                          </span>
                          <button
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={() => setStagedSig(null)}
                            className="text-red-600 cursor-pointer"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </div>
                        <img
                          src={stagedSig.dataUrl}
                          alt={stagedSig.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-auto object-contain pointer-events-none"
                        />
                      </div>
                    )}

                    {activeDoc.hasPageNumbers && (
                      <div className="mt-8 pt-2 border-t border-slate-100 text-center text-[9px] font-mono text-slate-400 tabular-nums">
                        Page {currentPage + 1} of {activeDoc.pages.length}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Floating Exit Full Screen Pill Button */}
              {isFullScreen && (
                <button
                  type="button"
                  onClick={() => setIsFullScreen(false)}
                  className="absolute bottom-5 right-4 z-30 px-3 py-2 rounded-full bg-slate-900/85 text-white text-[11px] font-semibold shadow-lg backdrop-blur-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <Minimize className="w-3.5 h-3.5" /> Exit Full Screen
                </button>
              )}

              {/* Signature Placement Commit Bar */}
              {!isFullScreen && stagedSig && (
                <div className="px-3 py-2 bg-[#0F4C5C] text-white flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-medium">Size</span>
                    <input
                      type="range"
                      min={20}
                      max={64}
                      value={stagedSig.widthPercent}
                      onChange={(e) =>
                        setStagedSig({ ...stagedSig, widthPercent: Number(e.target.value) })
                      }
                      className="w-16 accent-teal-300 cursor-pointer"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={commitStagedSignature}
                    className="px-2.5 py-1 rounded-lg bg-white text-[#0F4C5C] text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" /> Save Signed PDF
                  </button>
                </div>
              )}

              {/* Bottom Page-Jump Scrubber & Thumbnail Strip (Hidden in Full Screen) */}
              {!isFullScreen && (
                <div
                  className={`px-3 py-2 border-t shrink-0 space-y-1.5 ${
                    darkTheme ? 'bg-[#151C20] border-slate-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setGoToPageInput(String(currentPage + 1));
                        setShowGoToPage(true);
                      }}
                      className="text-[11px] font-mono tabular-nums font-semibold text-[#0F4C5C] dark:text-teal-300 underline underline-offset-2 cursor-pointer whitespace-nowrap"
                    >
                      P.{currentPage + 1}/{activeDoc.pages.length}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0, activeDoc.pages.length - 1)}
                      value={currentPage}
                      onChange={(e) => setCurrentPage(Number(e.target.value))}
                      aria-label="Page scrubber"
                      className="flex-1 accent-[#0F4C5C] cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setScrollAxis((a) => (a === 'VERTICAL' ? 'HORIZONTAL' : 'VERTICAL'))
                      }
                      className="p-1 rounded bg-slate-100 dark:bg-slate-800 cursor-pointer"
                      title="Toggle Vertical/Horizontal scroll"
                    >
                      {scrollAxis === 'VERTICAL' ? (
                        <ArrowUpDown className="w-3 h-3" />
                      ) : (
                        <ArrowLeftRight className="w-3 h-3" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectTab('sign')}
                      className="px-2 py-1 rounded-md bg-[#0F4C5C] text-white text-[10px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <PenTool className="w-3 h-3" /> Sign
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {activeDoc.pages.map((pg, idx) => (
                      <button
                        key={pg.id}
                        type="button"
                        onClick={() => setCurrentPage(idx)}
                        className={`px-2.5 py-1 rounded text-[10px] font-mono tabular-nums font-semibold shrink-0 transition-colors cursor-pointer ${
                          idx === currentPage
                            ? 'bg-[#0F4C5C] text-white'
                            : darkTheme
                              ? 'bg-slate-800 text-slate-300'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        P.{idx + 1}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Go to Page Modal Dialog */}
              {showGoToPage && (
                <div className="absolute inset-0 z-40 bg-black/50 flex items-center justify-center p-5">
                  <div
                    className={`w-full rounded-2xl p-4 space-y-3 shadow-xl border ${
                      darkTheme
                        ? 'bg-[#192126] border-slate-700 text-slate-100'
                        : 'bg-white border-slate-200 text-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold font-display">Go to Page</h4>
                      <button
                        type="button"
                        onClick={() => setShowGoToPage(false)}
                        className="p-1 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <p className={`text-xs ${mutedText}`}>
                      Enter page number between 1 and {activeDoc.pages.length}:
                    </p>
                    <input
                      type="number"
                      min={1}
                      max={activeDoc.pages.length}
                      value={goToPageInput}
                      onChange={(e) => setGoToPageInput(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border text-sm font-mono tabular-nums outline-none ${cardBg}`}
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentPage(0);
                          setShowGoToPage(false);
                        }}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${cardBg}`}
                      >
                        First
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentPage(activeDoc.pages.length - 1);
                          setShowGoToPage(false);
                        }}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${cardBg}`}
                      >
                        Last
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const num = parseInt(goToPageInput, 10);
                          if (!Number.isNaN(num) && num >= 1 && num <= activeDoc.pages.length) {
                            setCurrentPage(num - 1);
                            setShowGoToPage(false);
                          } else {
                            onNotify(`Enter a page from 1 to ${activeDoc.pages.length}.`);
                          }
                        }}
                        className="flex-1 py-1.5 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold cursor-pointer"
                      >
                        Jump to Page
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* In-Viewer Quick Actions / PDF Tools Bottom Sheet */}
              {showQuickTools && (
                <div className="absolute inset-0 z-40 bg-black/50 flex items-end">
                  <div
                    className={`w-full rounded-t-3xl p-4 space-y-3.5 max-h-[82%] overflow-y-auto studio-scroll ${
                      darkTheme ? 'bg-[#151C20] text-slate-100' : 'bg-white text-slate-900'
                    }`}
                  >
                    <div className="w-10 h-1 bg-slate-400/50 rounded-full mx-auto" />
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-bold font-display">PDF Quick Actions</h4>
                        <p className={`text-[11px] truncate max-w-[260px] ${mutedText}`}>
                          {activeDoc.name} · {formatBytes(activeDoc.sizeBytes)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowQuickTools(false)}
                        className="p-1 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* 1. Custom KB Compress */}
                    <div className={`p-3 rounded-2xl border space-y-2 ${cardBg}`}>
                      <p className="text-xs font-bold flex items-center gap-1.5">
                        <Sliders className="w-3.5 h-3.5 text-[#0F766E]" /> Custom KB Compress
                      </p>
                      <div className="flex items-center gap-1.5">
                        {['100', '200', '500'].map((kb) => (
                          <button
                            key={kb}
                            type="button"
                            onClick={() => setQuickTargetKb(kb)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border cursor-pointer ${
                              quickTargetKb === kb
                                ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                                : cardBg
                            }`}
                          >
                            {kb} KB
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={25}
                          max={20000}
                          value={quickTargetKb}
                          onChange={(e) => setQuickTargetKb(e.target.value)}
                          placeholder="Target KB"
                          className={`flex-1 px-2.5 py-1.5 rounded-lg border text-xs font-mono outline-none ${cardBg}`}
                        />
                        <button
                          type="button"
                          onClick={handleQuickCompressKb}
                          className="px-3 py-1.5 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                        >
                          Compress
                        </button>
                      </div>
                    </div>

                    {/* 2. Split / Extract Pages */}
                    <div className={`p-3 rounded-2xl border space-y-2 ${cardBg}`}>
                      <p className="text-xs font-bold flex items-center gap-1.5">
                        <Scissors className="w-3.5 h-3.5 text-[#0F766E]" /> Split / Extract Pages
                      </p>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={quickSplitRange}
                          onChange={(e) => setQuickSplitRange(e.target.value)}
                          placeholder="e.g. 1-2, 4"
                          className={`flex-1 px-2.5 py-1.5 rounded-lg border text-xs font-mono outline-none ${cardBg}`}
                        />
                        <button
                          type="button"
                          onClick={handleQuickSplit}
                          className="px-3 py-1.5 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                        >
                          Extract
                        </button>
                      </div>
                    </div>

                    {/* 3. Merge Another PDF with Active PDF */}
                    <div className={`p-3 rounded-2xl border space-y-2 ${cardBg}`}>
                      <p className="text-xs font-bold flex items-center gap-1.5">
                        <Merge className="w-3.5 h-3.5 text-[#0F766E]" /> Merge with Another PDF
                      </p>
                      <div className="space-y-1 max-h-24 overflow-y-auto studio-scroll">
                        {docs
                          .filter((d) => d.id !== activeDoc.id)
                          .map((other) => {
                            const picked = quickMergeIds.includes(other.id);
                            return (
                              <label
                                key={other.id}
                                className="flex items-center gap-2 text-[11px] py-1 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={picked}
                                  onChange={() =>
                                    setQuickMergeIds((prev) =>
                                      prev.includes(other.id)
                                        ? prev.filter((id) => id !== other.id)
                                        : [...prev, other.id]
                                    )
                                  }
                                  className="accent-[#0F4C5C]"
                                />
                                <span className="truncate flex-1">{other.name}</span>
                              </label>
                            );
                          })}
                      </div>
                      <button
                        type="button"
                        disabled={quickMergeIds.length === 0}
                        onClick={handleQuickMergeInViewer}
                        className="w-full py-1.5 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        Merge Selected ({quickMergeIds.length + 1} files)
                      </button>
                    </div>

                    {/* 4. Watermark + Direct Share */}
                    <div className={`p-3 rounded-2xl border space-y-2 ${cardBg}`}>
                      <p className="text-xs font-bold flex items-center gap-1.5">
                        <Stamp className="w-3.5 h-3.5 text-[#0F766E]" /> Watermark & Share
                      </p>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={quickWatermark}
                          onChange={(e) => setQuickWatermark(e.target.value)}
                          placeholder="CONFIDENTIAL"
                          className={`flex-1 px-2.5 py-1.5 rounded-lg border text-xs font-mono outline-none ${cardBg}`}
                        />
                        <button
                          type="button"
                          onClick={handleQuickWatermark}
                          className="px-3 py-1.5 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold cursor-pointer"
                        >
                          Stamp
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowQuickTools(false);
                          onShareDocs([activeDoc]);
                        }}
                        className="w-full py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" /> Share Open PDF Directly
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Outline / Table of Contents Bottom Sheet */}
              {showOutline && (
                <div className="absolute inset-0 z-30 bg-black/45 flex items-end">
                  <div
                    className={`w-full rounded-t-3xl p-4 space-y-3 max-h-[65%] overflow-y-auto ${
                      darkTheme ? 'bg-[#192126] text-slate-100' : 'bg-white text-slate-900'
                    }`}
                  >
                    <div className="w-10 h-1 bg-slate-400/50 rounded-full mx-auto" />
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold font-display">Table of Contents</h4>
                      <button
                        type="button"
                        onClick={() => setShowOutline(false)}
                        className="p-1 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="divide-y divide-slate-200/60 dark:divide-slate-800">
                      {activeDoc.outline.map((item, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setCurrentPage(item.pageIndex);
                            setShowOutline(false);
                          }}
                          className="w-full flex items-center justify-between py-2.5 text-left text-xs hover:text-[#0F766E] cursor-pointer"
                        >
                          <span className="truncate pr-2">{item.title}</span>
                          <span className="font-mono text-[11px] tabular-nums text-slate-400 shrink-0">
                            P.{item.pageIndex + 1}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SCREEN 3: E-SIGN STUDIO (टोकन / सिग्नेचर) */}
          {activeTab === 'sign' && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="px-4 py-2.5 shrink-0">
                <h2 className="text-base font-bold font-display">E-Sign Studio</h2>
                <p className={`text-[11px] ${mutedText}`}>
                  टोकन / सिग्नेचर · Draw, Stamp, PNG & PKCS#12
                </p>
              </div>

              <div className="px-4 pb-2 shrink-0">
                <div
                  className={`grid grid-cols-4 p-1 rounded-xl text-[11px] font-semibold ${
                    darkTheme ? 'bg-[#192126]' : 'bg-slate-200/70'
                  }`}
                >
                  {(
                    [
                      ['draw', 'Draw'],
                      ['type', 'Stamp'],
                      ['png', 'PNG'],
                      ['pkcs12', 'PKCS#12'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSignSubTab(key)}
                      className={`py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        signSubTab === key
                          ? darkTheme
                            ? 'bg-[#0F4C5C] text-white'
                            : 'bg-white text-slate-900 shadow-xs'
                          : mutedText
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto studio-scroll px-4 pb-6 space-y-4">
                {signSubTab === 'draw' && (
                  <SignaturePadCanvas
                    dark={darkTheme}
                    onSaveSignature={(dataUrl, label) =>
                      stageAndOpenViewer(dataUrl, label, 'DRAW')
                    }
                  />
                )}

                {signSubTab === 'type' && (
                  <div className="space-y-3">
                    <div>
                      <label className={`block text-[11px] font-medium mb-1 ${mutedText}`}>
                        Signatory Name
                      </label>
                      <input
                        type="text"
                        value={typedName}
                        onChange={(e) => setTypedName(e.target.value)}
                        className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${cardBg}`}
                      />
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                      {(['cursive', 'serif', 'mono', 'formal'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setTypedStyle(st)}
                          className={`py-1.5 rounded-lg text-[11px] font-medium capitalize border cursor-pointer ${
                            typedStyle === st
                              ? 'border-[#0F766E] bg-teal-50 text-[#0F4C5C] dark:bg-teal-950 dark:text-teal-200'
                              : cardBg
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {(['NONE', 'VERIFIED', 'APPROVED', 'CONFIDENTIAL', 'PAID'] as const).map(
                        (badge) => (
                          <button
                            key={badge}
                            type="button"
                            onClick={() => setStampBadge(badge)}
                            className={`px-2 py-1 rounded-md text-[10px] font-mono font-semibold border cursor-pointer ${
                              stampBadge === badge
                                ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                                : cardBg
                            }`}
                          >
                            {badge}
                          </button>
                        )
                      )}
                    </div>

                    <label className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeStampDate}
                        onChange={(e) => setIncludeStampDate(e.target.checked)}
                        className="accent-[#0F4C5C]"
                      />
                      Include local date & timestamp
                    </label>

                    <div className="rounded-xl border border-slate-200 bg-white p-3 text-slate-900">
                      {stampBadge !== 'NONE' && (
                        <span className="block text-[10px] font-mono font-bold text-[#0F766E]">
                          {stampBadge}
                        </span>
                      )}
                      <div
                        className={`text-2xl my-1 ${
                          typedStyle === 'cursive'
                            ? 'font-[Caveat]'
                            : typedStyle === 'serif'
                              ? 'font-[Playfair_Display] italic'
                              : typedStyle === 'mono'
                                ? 'font-mono text-lg'
                                : 'font-display font-bold text-xl'
                        }`}
                      >
                        {typedName || 'Authorized Signatory'}
                      </div>
                      {includeStampDate && (
                        <span className="block text-[10px] font-mono text-slate-500">
                          Signed locally · {new Date().toLocaleDateString('en-IN')}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const url = generateTypedStampDataUrl(
                          typedName,
                          typedStyle,
                          stampBadge,
                          includeStampDate
                        );
                        stageAndOpenViewer(url, `${typedName} (${stampBadge})`, 'TYPE_STAMP');
                      }}
                      className="w-full py-2.5 rounded-xl bg-[#0F4C5C] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Stamp className="w-4 h-4" /> Place Stamp on PDF
                    </button>
                  </div>
                )}

                {signSubTab === 'png' && (
                  <div className="space-y-3">
                    <div className={`p-4 rounded-2xl border text-center space-y-2.5 ${cardBg}`}>
                      <ImageIcon className="w-7 h-7 text-[#0F766E] mx-auto" />
                      <p className="text-xs font-semibold">Import Transparent PNG Signature / Seal</p>
                      <p className={`text-[11px] ${mutedText}`}>
                        Uses Android Storage Access Framework to read PNG directly from Gallery without cloud upload.
                      </p>
                      <button
                        type="button"
                        onClick={() => pngInputRef.current?.click()}
                        className="w-full py-2 rounded-xl bg-[#0F4C5C] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" /> Pick Local PNG File
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const sealUrl = generateSampleSealPngDataUrl();
                        stageAndOpenViewer(sealUrl, 'Official Corporate Seal PNG', 'IMAGE');
                      }}
                      className={`w-full py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${cardBg}`}
                    >
                      Use Sample Official Rubber Seal PNG
                    </button>
                  </div>
                )}

                {signSubTab === 'pkcs12' && (
                  <div className="space-y-2.5">
                    <div className={`p-3 rounded-xl border space-y-2 ${cardBg}`}>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-[#0F766E]" /> PKCS#12 (.pfx / .p12)
                        </span>
                        <button
                          type="button"
                          onClick={() => p12InputRef.current?.click()}
                          className="text-[11px] font-semibold text-[#0F766E] underline cursor-pointer"
                        >
                          Browse .pfx
                        </button>
                      </div>
                      <p className="text-[11px] font-mono truncate text-slate-500">
                        File: {p12FileName}
                      </p>
                    </div>

                    <input
                      type="password"
                      value={p12Password}
                      onChange={(e) => setP12Password(e.target.value)}
                      placeholder="Certificate Passphrase"
                      className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${cardBg}`}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={p12Reason}
                        onChange={(e) => setP12Reason(e.target.value)}
                        placeholder="Signing Reason"
                        className={`px-2.5 py-2 rounded-xl border text-xs outline-none ${cardBg}`}
                      />
                      <input
                        type="text"
                        value={p12Location}
                        onChange={(e) => setP12Location(e.target.value)}
                        placeholder="Location"
                        className={`px-2.5 py-2 rounded-xl border text-xs outline-none ${cardBg}`}
                      />
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (!p12Password.trim()) {
                            onNotify('Enter the certificate passphrase to unlock PKCS#12 keystore.');
                            return;
                          }
                          setP12Verified({
                            cn: 'Akshay Sharma (Class-3 Signer)',
                            issuer: 'eMudhra Sub-CA for Class 3',
                            serial: '4A9F82C1D0E4B7',
                            validUntil: '18 Nov 2028',
                          });
                          onNotify('PKCS#12 X.509 certificate chain verified locally.');
                        }}
                        className={`flex-1 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${cardBg}`}
                      >
                        Verify Cert
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const info = p12Verified ?? {
                            cn: 'Akshay Sharma (Class-3 Signer)',
                            issuer: 'eMudhra Sub-CA for Class 3',
                            serial: '4A9F82C1D0E4B7',
                            validUntil: '18 Nov 2028',
                          };
                          const ts = new Date().toISOString().slice(0, 16).replace('T', ' ');
                          const dataUrl = generatePkcs12BlockDataUrl({
                            cn: info.cn,
                            issuer: info.issuer,
                            serial: info.serial,
                            reason: p12Reason,
                            location: p12Location,
                            timestamp: ts,
                          });
                          stageAndOpenViewer(dataUrl, `PKCS#12: ${info.cn}`, 'PKCS12', {
                            cn: info.cn,
                            issuer: info.issuer,
                            reason: p12Reason,
                            location: p12Location,
                            timestamp: ts,
                          });
                        }}
                        className="flex-1 py-2 rounded-xl bg-[#0F4C5C] text-white text-xs font-semibold cursor-pointer"
                      >
                        Apply X.509 Block
                      </button>
                    </div>

                    {p12Verified && (
                      <div className="p-3 rounded-xl border border-emerald-600/30 bg-emerald-50/70 dark:bg-emerald-950/30 text-[11px] space-y-1">
                        <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                          Verified X.509 Certificate
                        </p>
                        <p className="font-mono text-[10px]">CN: {p12Verified.cn}</p>
                        <p className="font-mono text-[10px]">Issuer: {p12Verified.issuer}</p>
                        <p className="font-mono text-[10px]">Valid Until: {p12Verified.validUntil}</p>
                      </div>
                    )}
                  </div>
                )}

                {savedSignatures.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <p className={`text-[11px] font-semibold ${mutedText}`}>
                      Saved Offline Vault ({savedSignatures.length})
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {savedSignatures.slice(0, 4).map((sig) => (
                        <button
                          key={sig.id}
                          type="button"
                          onClick={() =>
                            stageAndOpenViewer(sig.dataUrl, sig.title, sig.type, sig.certMeta)
                          }
                          className={`p-2 rounded-xl border text-left space-y-1 cursor-pointer ${cardBg}`}
                        >
                          <div className="h-10 bg-white rounded flex items-center justify-center p-1">
                            <img
                              src={sig.dataUrl}
                              alt={sig.title}
                              referrerPolicy="no-referrer"
                              className="max-h-full max-w-full object-contain"
                            />
                          </div>
                          <p className="text-[10px] font-medium truncate">{sig.title}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SCREEN 4: OFFLINE TOOLKIT MENU */}
          {activeTab === 'tools' && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="px-4 py-2.5 shrink-0">
                <h2 className="text-base font-bold font-display">Offline PDF Toolkit</h2>
                <p className={`text-[11px] ${mutedText}`}>
                  Powered by pdfbox-android · Zero Network
                </p>
              </div>
              <div className="flex-1 overflow-y-auto studio-scroll px-4 pb-4 space-y-2">
                {[
                  { key: 'merge', title: 'Merge PDFs', desc: 'Combine multiple files & reorder', icon: Merge },
                  { key: 'split', title: 'Split & Extract Pages', desc: 'Range expressions (1-5, 8) or delete pages', icon: Scissors },
                  { key: 'compress', title: 'Custom KB Compress', desc: 'Target exact 100 KB / 200 KB / 500 KB size', icon: Sliders },
                  { key: 'images', title: 'Image to PDF & PDF to PNG', desc: 'Compile gallery photos or export HD PNG', icon: ImageIcon },
                  { key: 'rotate', title: 'Rotate & Reorder Pages', desc: 'Rotate 90° / 180° / 270° & arrange order', icon: RotateCw },
                  { key: 'security', title: 'Password Protect & Unlock', desc: 'AES-256 encryption & password removal', icon: Lock },
                  { key: 'watermark', title: 'Watermark & Page Numbers', desc: 'Diagonal stamps & automatic footer paging', icon: KeyRound },
                ].map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.key}
                      type="button"
                      onClick={() => {
                        if (tool.key === 'images' && activeDoc) {
                          exportSimulatedPageToPng(activeDoc, currentPage);
                          onNotify(`Exported Page ${currentPage + 1} of ${activeDoc.name} as HD PNG.`);
                        }
                        onJumpToToolkitLab(tool.key);
                      }}
                      className={`w-full flex items-center gap-3 p-3 rounded-2xl border text-left transition-colors cursor-pointer ${cardBg} hover:border-[#0F766E]`}
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          darkTheme ? 'bg-teal-950 text-teal-300' : 'bg-teal-50 text-[#0F4C5C]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold">{tool.title}</p>
                        <p className={`text-[11px] truncate ${mutedText}`}>{tool.desc}</p>
                      </div>
                      <ChevronRight className={`w-4 h-4 shrink-0 ${mutedText}`} />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Material 3 Bottom Navigation Bar (Hidden during Full-Screen Reading) */}
          {!hideChrome && (
            <>
              <nav
                className={`grid grid-cols-4 border-t px-2 pt-1.5 pb-2 shrink-0 ${
                  darkTheme ? 'bg-[#151C20] border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                {(
                  [
                    ['home', 'Home', Home],
                    ['viewer', 'Reader', FileText],
                    ['sign', 'E-Sign', PenTool],
                    ['tools', 'Toolkit', Wrench],
                  ] as const
                ).map(([tabKey, label, Icon]) => {
                  const active = activeTab === tabKey;
                  return (
                    <button
                      key={tabKey}
                      type="button"
                      onClick={() => onSelectTab(tabKey)}
                      className="flex flex-col items-center justify-center gap-1 py-1 cursor-pointer"
                    >
                      <div
                        className={`px-3.5 py-1 rounded-full transition-colors ${
                          active
                            ? darkTheme
                              ? 'bg-teal-900/70 text-teal-200'
                              : 'bg-[#CDEEF6] text-[#001F27]'
                            : mutedText
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <span
                        className={`text-[10px] font-semibold ${
                          active
                            ? darkTheme
                              ? 'text-teal-200'
                              : 'text-[#0F4C5C]'
                            : mutedText
                        }`}
                      >
                        {label}
                      </span>
                    </button>
                  );
                })}
              </nav>

              <div
                className={`flex justify-center pb-2 pt-0.5 shrink-0 ${
                  darkTheme ? 'bg-[#151C20]' : 'bg-white'
                }`}
              >
                <div className="w-28 h-1 rounded-full bg-slate-400/50" />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
