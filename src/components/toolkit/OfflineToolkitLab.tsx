import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  FilePlus2,
  Image as ImageIcon,
  Lock,
  Merge,
  RotateCw,
  Scissors,
  Sliders,
  Stamp,
  Unlock,
  Upload,
} from 'lucide-react';
import {
  SimulatedPdfDoc,
  SimulatedPdfPage,
  exportSimulatedPageToPng,
  formatBytes,
  parsePageRange,
} from '../../data/pdfModels';
import { PendingEditDraft } from '../simulator/AndroidPhoneSimulator';

export type ToolkitKey =
  | 'merge'
  | 'split'
  | 'images'
  | 'rotate'
  | 'compress'
  | 'security'
  | 'watermark';

interface OfflineToolkitLabProps {
  docs: SimulatedPdfDoc[];
  activeDocId: string;
  initialTool: ToolkitKey;
  onSelectDoc: (docId: string) => void;
  onStageEditForRename: (draft: PendingEditDraft) => void;
  onUpdateDoc: (doc: SimulatedPdfDoc) => void;
  onOpenInSimulator: (docId: string) => void;
  onNotify: (message: string) => void;
}

const TOOL_TABS: { key: ToolkitKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'merge', label: 'Merge PDFs', icon: Merge },
  { key: 'split', label: 'Split & Extract', icon: Scissors },
  { key: 'compress', label: 'Custom KB Compress', icon: Sliders },
  { key: 'images', label: 'Image / PNG', icon: ImageIcon },
  { key: 'rotate', label: 'Rotate & Order', icon: RotateCw },
  { key: 'security', label: 'Protect / Unlock', icon: Lock },
  { key: 'watermark', label: 'Watermark & Pages', icon: Stamp },
];

export const OfflineToolkitLab: React.FC<OfflineToolkitLabProps> = ({
  docs,
  activeDocId,
  initialTool,
  onSelectDoc,
  onStageEditForRename,
  onUpdateDoc,
  onOpenInSimulator,
  onNotify,
}) => {
  const [activeTool, setActiveTool] = useState<ToolkitKey>(initialTool);
  const activeDoc = useMemo(
    () => docs.find((d) => d.id === activeDocId) ?? docs[0],
    [docs, activeDocId]
  );

  // Merge state
  const [mergeOrder, setMergeOrder] = useState<string[]>(() => docs.slice(0, 2).map((d) => d.id));
  const [mergedFileName, setMergedFileName] = useState('Merged_Bundle_2026.pdf');

  // Split state
  const [splitExpr, setSplitExpr] = useState('1-2, 4');
  const [splitMode, setSplitMode] = useState<'extract' | 'delete'>('extract');

  // Images to PDF state
  const [uploadedPhotoNames, setUploadedPhotoNames] = useState<string[]>([
    'Scanned_Contract_Front.jpg',
    'ID_Verification_Back.png',
  ]);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Custom KB Compress state
  const [targetKbInput, setTargetKbInput] = useState<string>('200');

  // Security state
  const [passwordInput, setPasswordInput] = useState('VajraSecure#26');
  const [ownerPasswordInput, setOwnerPasswordInput] = useState('AdminOwner#26');

  // Watermark state
  const [watermarkText, setWatermarkText] = useState(activeDoc?.watermarkText ?? 'CONFIDENTIAL');
  const [watermarkOpacity, setWatermarkOpacity] = useState(activeDoc?.watermarkOpacity ?? 0.24);
  const [enablePageNums, setEnablePageNums] = useState(activeDoc?.hasPageNumbers ?? true);

  React.useEffect(() => {
    setActiveTool(initialTool);
  }, [initialTool]);

  const toggleMergeSelection = (id: string) => {
    setMergeOrder((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const moveMergeItem = (index: number, delta: number) => {
    setMergeOrder((prev) => {
      const next = [...prev];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleRunMerge = () => {
    const selectedDocs = mergeOrder
      .map((id) => docs.find((d) => d.id === id))
      .filter((d): d is SimulatedPdfDoc => Boolean(d));
    if (selectedDocs.length < 2) {
      onNotify('Select at least 2 PDF files to merge.');
      return;
    }

    const combinedPages: SimulatedPdfPage[] = selectedDocs.flatMap((doc, dIdx) =>
      doc.pages.map((p, pIdx) => ({
        ...p,
        id: `merged-${Date.now()}-${dIdx}-${pIdx}`,
      }))
    );
    const totalBytes = selectedDocs.reduce((acc, d) => acc + d.sizeBytes, 0);

    const newDoc: SimulatedPdfDoc = {
      id: `doc-merged-${Date.now()}`,
      name: mergedFileName.endsWith('.pdf') ? mergedFileName : `${mergedFileName}.pdf`,
      sizeBytes: totalBytes,
      lastOpened: 'Just now',
      pages: combinedPages,
      outline: selectedDocs.map((d, idx) => ({
        title: d.name,
        pageIndex: selectedDocs.slice(0, idx).reduce((sum, prev) => sum + prev.pages.length, 0),
        depth: 0,
      })),
      bookmarks: [],
      signatures: [],
      hasPageNumbers: true,
    };

    onStageEditForRename({
      doc: newDoc,
      editSummary: `Merged ${selectedDocs.length} PDFs (${combinedPages.length} pages total)`,
      resultBytes: totalBytes,
    });
  };

  const handleRunSplit = () => {
    if (!activeDoc) return;
    const indices = parsePageRange(splitExpr, activeDoc.pages.length);
    if (indices.length === 0) {
      onNotify('Enter a valid page range such as "1-2, 4".');
      return;
    }

    const finalPages =
      splitMode === 'extract'
        ? indices.map((idx) => ({ ...activeDoc.pages[idx], id: `split-${Date.now()}-${idx}` }))
        : activeDoc.pages
            .filter((_, idx) => !indices.includes(idx))
            .map((p, idx) => ({ ...p, id: `trimmed-${Date.now()}-${idx}` }));

    if (finalPages.length === 0) {
      onNotify('Cannot delete every page in the document.');
      return;
    }

    const estBytes = Math.max(
      32_000,
      Math.round((activeDoc.sizeBytes * finalPages.length) / activeDoc.pages.length)
    );
    const newDoc: SimulatedPdfDoc = {
      id: `doc-split-${Date.now()}`,
      name: `${splitMode === 'extract' ? 'Extracted' : 'Trimmed'}_${activeDoc.name}`,
      sizeBytes: estBytes,
      lastOpened: 'Just now',
      pages: finalPages,
      outline: finalPages.map((p, i) => ({ title: p.heading, pageIndex: i, depth: 0 })),
      bookmarks: [],
      signatures: [],
      hasPageNumbers: true,
    };

    onStageEditForRename({
      doc: newDoc,
      editSummary: `${splitMode === 'extract' ? 'Extracted' : 'Trimmed to'} ${finalPages.length} page(s)`,
      resultBytes: estBytes,
    });
  };

  const handleCompileImagesToPdf = () => {
    if (uploadedPhotoNames.length === 0) {
      onNotify('Add at least one image first.');
      return;
    }
    const pages: SimulatedPdfPage[] = uploadedPhotoNames.map((fileName, idx) => ({
      id: `img-pg-${Date.now()}-${idx}`,
      heading: `Scanned Image Page ${idx + 1}`,
      subheading: `Source: ${fileName} · A4 Auto-Fitted`,
      rotation: 0,
      paragraphs: [
        `Embedded offline via PdfBox LosslessFactory from local Android gallery image "${fileName}".`,
        'Aspect ratio preserved inside A4 bounds (595 x 842 pt) with 24pt clean print margins.',
      ],
    }));

    const estBytes = uploadedPhotoNames.length * 420_000;
    const newDoc: SimulatedPdfDoc = {
      id: `doc-imgpdf-${Date.now()}`,
      name: `Scan_Batch_${uploadedPhotoNames.length}pages.pdf`,
      sizeBytes: estBytes,
      lastOpened: 'Just now',
      pages,
      outline: pages.map((p, idx) => ({ title: p.heading, pageIndex: idx, depth: 0 })),
      bookmarks: [],
      signatures: [],
      hasPageNumbers: true,
    };
    onStageEditForRename({
      doc: newDoc,
      editSummary: `Compiled ${uploadedPhotoNames.length} gallery image(s) to PDF`,
      resultBytes: estBytes,
    });
  };

  const handleRotatePage = (pageIdx: number, deltaDeg: number) => {
    if (!activeDoc) return;
    const updatedPages = activeDoc.pages.map((p, i) =>
      i === pageIdx ? { ...p, rotation: (p.rotation + deltaDeg + 360) % 360 } : p
    );
    onUpdateDoc({ ...activeDoc, pages: updatedPages });
    onNotify(`Rotated Page ${pageIdx + 1} to ${(activeDoc.pages[pageIdx].rotation + deltaDeg + 360) % 360}°.`);
  };

  const handleReorderPage = (pageIdx: number, delta: number) => {
    if (!activeDoc) return;
    const target = pageIdx + delta;
    if (target < 0 || target >= activeDoc.pages.length) return;
    const nextPages = [...activeDoc.pages];
    [nextPages[pageIdx], nextPages[target]] = [nextPages[target], nextPages[pageIdx]];
    onUpdateDoc({ ...activeDoc, pages: nextPages });
    onNotify(`Moved Page ${pageIdx + 1} to position ${target + 1}.`);
  };

  const handleSaveRotatedCopy = () => {
    if (!activeDoc) return;
    const baseName = activeDoc.name.replace(/\.pdf$/i, '');
    onStageEditForRename({
      doc: {
        ...activeDoc,
        id: `doc-rotcopy-${Date.now()}`,
        name: `${baseName}_reordered.pdf`,
        lastOpened: 'Just now',
      },
      editSummary: 'Saved rotated & reordered page layout',
      resultBytes: activeDoc.sizeBytes,
    });
  };

  const parsedTargetKb = Math.max(25, Math.min(50000, parseInt(targetKbInput, 10) || 200));
  const projectedCompressedBytes = activeDoc
    ? activeDoc.sizeBytes <= parsedTargetKb * 1024
      ? Math.max(24_000, Math.round(activeDoc.sizeBytes * 0.85))
      : Math.max(24_000, Math.round(parsedTargetKb * 1024 * 0.96))
    : 0;

  const handleRunCustomKbCompress = () => {
    if (!activeDoc) return;
    const baseName = activeDoc.name.replace(/\.pdf$/i, '');
    const newDoc: SimulatedPdfDoc = {
      ...activeDoc,
      id: `doc-comp-${Date.now()}`,
      name: `${baseName}_${parsedTargetKb}KB.pdf`,
      sizeBytes: projectedCompressedBytes,
      lastOpened: 'Just now',
    };
    onStageEditForRename({
      doc: newDoc,
      editSummary: `Compressed to target ~${parsedTargetKb} KB`,
      originalBytes: activeDoc.sizeBytes,
      resultBytes: projectedCompressedBytes,
    });
  };

  const handleSecurityAction = (mode: 'lock' | 'unlock') => {
    if (!activeDoc) return;
    if (!passwordInput.trim()) {
      onNotify('Enter a valid password first.');
      return;
    }
    const baseName = activeDoc.name.replace(/\.pdf$/i, '');
    const updated: SimulatedPdfDoc = {
      ...activeDoc,
      id: `doc-sec-${Date.now()}`,
      name: `${baseName}_${mode === 'lock' ? 'locked' : 'unlocked'}.pdf`,
      isPasswordProtected: mode === 'lock',
      passwordHint: mode === 'lock' ? 'AES-256 Protected' : undefined,
      lastOpened: 'Just now',
    };
    onStageEditForRename({
      doc: updated,
      editSummary:
        mode === 'lock'
          ? 'Encrypted PDF with AES-256 password protection'
          : 'Removed PDF password encryption',
      resultBytes: updated.sizeBytes,
    });
  };

  const handleApplyWatermark = () => {
    if (!activeDoc) return;
    const baseName = activeDoc.name.replace(/\.pdf$/i, '');
    const updated: SimulatedPdfDoc = {
      ...activeDoc,
      id: `doc-wm-${Date.now()}`,
      name: `${baseName}_watermarked.pdf`,
      watermarkText: watermarkText.trim() || undefined,
      watermarkOpacity,
      hasPageNumbers: enablePageNums,
      lastOpened: 'Just now',
    };
    onStageEditForRename({
      doc: updated,
      editSummary: `Applied watermark "${watermarkText.trim() || 'None'}" & page numbering`,
      resultBytes: updated.sizeBytes,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold font-display text-slate-900 tracking-tight">
            Offline PDF Toolkit Lab
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Every edit runs locally and opens the instant <span className="font-semibold text-slate-900">Rename & Save</span> dialog with direct Share support.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="toolkit-doc-select" className="text-xs font-medium text-slate-500 whitespace-nowrap">
            Active PDF
          </label>
          <select
            id="toolkit-doc-select"
            value={activeDoc?.id ?? ''}
            onChange={(e) => onSelectDoc(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-900 outline-none focus:border-[#0F4C5C] max-w-[260px] truncate"
          >
            {docs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.pages.length}p · {formatBytes(d.sizeBytes)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Interactive Tool Segmented Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {TOOL_TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTool === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTool(t.key)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#0F4C5C] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Main Workbench Panel */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        {/* 1. MERGE PDFs */}
        {activeTool === 'merge' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-3">
              <h2 className="text-base font-bold font-display text-slate-900">
                Select & Reorder Local PDFs
              </h2>
              <p className="text-xs text-slate-500">
                Uses <code className="font-mono">PDFMergerUtility</code> with temp-file streaming so large merges never trigger OutOfMemoryError.
              </p>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {docs.map((doc) => {
                  const orderIndex = mergeOrder.indexOf(doc.id);
                  const selected = orderIndex !== -1;
                  return (
                    <div
                      key={doc.id}
                      className={`flex items-center justify-between gap-3 px-4 py-3 ${
                        selected ? 'bg-teal-50/40' : 'bg-white'
                      }`}
                    >
                      <label className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleMergeSelection(doc.id)}
                          className="accent-[#0F4C5C] w-4 h-4"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 truncate">{doc.name}</p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            {doc.pages.length} pages · {formatBytes(doc.sizeBytes)}
                          </p>
                        </div>
                      </label>
                      {selected && (
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-[11px] font-mono tabular-nums text-[#0F4C5C] mr-1">
                            #{orderIndex + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => moveMergeItem(orderIndex, -1)}
                            disabled={orderIndex === 0}
                            className="p-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                            aria-label="Move up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveMergeItem(orderIndex, 1)}
                            disabled={orderIndex === mergeOrder.length - 1}
                            className="p-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                            aria-label="Move down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <h3 className="text-sm font-bold font-display text-slate-900">Merge Output Settings</h3>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Suggested Filename
                </label>
                <input
                  type="text"
                  value={mergedFileName}
                  onChange={(e) => setMergedFileName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-mono border border-slate-200 rounded-lg outline-none focus:border-[#0F4C5C]"
                />
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Queued Documents</span>
                  <span className="font-mono font-semibold tabular-nums">{mergeOrder.length} files</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Output Pages</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {mergeOrder.reduce(
                      (sum, id) => sum + (docs.find((d) => d.id === id)?.pages.length ?? 0),
                      0
                    )}{' '}
                    pages
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRunMerge}
                disabled={mergeOrder.length < 2}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#0B3B48] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
              >
                <Merge className="w-4 h-4" /> Merge & Rename
              </button>
            </div>
          </div>
        )}

        {/* 2. SPLIT & EXTRACT */}
        {activeTool === 'split' && activeDoc && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-3">
              <h2 className="text-base font-bold font-display text-slate-900">
                Pages in {activeDoc.name}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {activeDoc.pages.map((pg, idx) => {
                  const selectedIndices = parsePageRange(splitExpr, activeDoc.pages.length);
                  const isTargeted = selectedIndices.includes(idx);
                  return (
                    <button
                      key={pg.id}
                      type="button"
                      onClick={() => {
                        const set = new Set(selectedIndices);
                        if (set.has(idx)) set.delete(idx);
                        else set.add(idx);
                        const sorted = Array.from(set)
                          .sort((a, b) => a - b)
                          .map((n) => n + 1);
                        setSplitExpr(sorted.join(', '));
                      }}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        isTargeted
                          ? splitMode === 'extract'
                            ? 'border-[#0F766E] bg-teal-50/60'
                            : 'border-red-500 bg-red-50/50'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 mb-1">
                        <span>Page {idx + 1}</span>
                        <span>{isTargeted ? (splitMode === 'extract' ? 'Keep' : 'Drop') : '—'}</span>
                      </div>
                      <p className="text-xs font-semibold text-slate-900 line-clamp-2">{pg.heading}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <h3 className="text-sm font-bold font-display text-slate-900">Range Configuration</h3>
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setSplitMode('extract')}
                  className={`py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    splitMode === 'extract' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Extract Selected
                </button>
                <button
                  type="button"
                  onClick={() => setSplitMode('delete')}
                  className={`py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    splitMode === 'delete' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Delete Selected
                </button>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Page Range Expression (e.g. 1-3, 5)
                </label>
                <input
                  type="text"
                  value={splitExpr}
                  onChange={(e) => setSplitExpr(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-mono border border-slate-200 rounded-lg outline-none focus:border-[#0F4C5C]"
                />
              </div>
              <button
                type="button"
                onClick={handleRunSplit}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#0B3B48] transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Scissors className="w-4 h-4" />
                {splitMode === 'extract' ? 'Extract & Rename PDF' : 'Remove Pages & Rename PDF'}
              </button>
            </div>
          </div>
        )}

        {/* 3. CUSTOM TARGET KB COMPRESS */}
        {activeTool === 'compress' && activeDoc && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-4">
              <h2 className="text-base font-bold font-display text-slate-900">
                Custom Target KB Compression
              </h2>
              <p className="text-xs text-slate-600">
                Enter any desired file size in KB (e.g., 100 KB for portals, 200 KB for email, 500 KB for high-clarity scans). In Android, <code className="font-mono">compressPdfToTargetKb()</code> iteratively tunes embedded JPEG quality & bitmap scale until the file meets your target.
              </p>

              <div className="flex flex-wrap gap-2">
                {['100', '200', '350', '500', '1000'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTargetKbInput(preset)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                      targetKbInput === preset
                        ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {preset} KB
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Custom Target File Size (KB)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={25}
                    max={50000}
                    value={targetKbInput}
                    onChange={(e) => setTargetKbInput(e.target.value)}
                    className="w-full max-w-[240px] px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-200 rounded-lg outline-none focus:border-[#0F4C5C]"
                  />
                  <span className="text-xs font-mono text-slate-500">KB</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Before Size</span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {formatBytes(activeDoc.sizeBytes)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">After Compression (Target {parsedTargetKb} KB)</span>
                  <span className="font-mono font-bold text-[#0F766E] tabular-nums">
                    {formatBytes(projectedCompressedBytes)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200">
                  <span className="text-slate-500">Size Reduction</span>
                  <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {Math.max(
                      0,
                      Math.round(((activeDoc.sizeBytes - projectedCompressedBytes) / activeDoc.sizeBytes) * 100)
                    )}
                    % smaller
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRunCustomKbCompress}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#0B3B48] cursor-pointer"
              >
                Compress to ~{parsedTargetKb} KB & Rename
              </button>
            </div>
          </div>
        )}

        {/* 4. IMAGE TO PDF & PDF TO PNG */}
        {activeTool === 'images' && activeDoc && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-4">
              <h2 className="text-base font-bold font-display text-slate-900">
                Image to PDF Compiler
              </h2>
              <p className="text-xs text-slate-600">
                Select camera or gallery images to fit cleanly onto A4 PDF pages offline.
              </p>
              <input
                ref={photoInputRef}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  if (files.length > 0) {
                    setUploadedPhotoNames((prev) => [...prev, ...files.map((f) => f.name)]);
                  }
                  e.target.value = '';
                }}
              />
              <div className="space-y-2">
                {uploadedPhotoNames.map((name, idx) => (
                  <div
                    key={`${name}-${idx}`}
                    className="flex items-center justify-between px-3.5 py-2 rounded-lg border border-slate-200 text-xs"
                  >
                    <span className="truncate font-mono">{idx + 1}. {name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setUploadedPhotoNames((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-slate-400 hover:text-red-600 text-xs cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="px-4 py-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" /> Add Local Photos
                </button>
                <button
                  type="button"
                  onClick={handleCompileImagesToPdf}
                  className="flex-1 py-2.5 px-4 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#0B3B48] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FilePlus2 className="w-4 h-4" /> Build & Rename PDF
                </button>
              </div>
            </div>

            <div className="space-y-4 lg:border-l lg:border-slate-200 lg:pl-8">
              <h2 className="text-base font-bold font-display text-slate-900">
                Export PDF Pages to High-Res PNG
              </h2>
              <p className="text-xs text-slate-600">
                Renders pages from <span className="font-semibold text-slate-900">{activeDoc.name}</span> at 1240×1754px directly to your device.
              </p>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                {activeDoc.pages.map((pg, idx) => (
                  <div key={pg.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                    <div className="min-w-0 pr-3">
                      <span className="font-mono text-slate-500 mr-2">P.{idx + 1}</span>
                      <span className="font-medium text-slate-900 truncate">{pg.heading}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        exportSimulatedPageToPng(activeDoc, idx);
                        onNotify(`Downloaded Page ${idx + 1} as 1240×1754 PNG.`);
                      }}
                      className="px-3 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Export PNG
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 5. ROTATE & REORDER */}
        {activeTool === 'rotate' && activeDoc && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold font-display text-slate-900">
                  Rotate (90°/180°/270°) & Rearrange Pages
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Adjust pages below, then save with a custom filename.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenInSimulator(activeDoc.id)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  Inspect in Phone
                </button>
                <button
                  type="button"
                  onClick={handleSaveRotatedCopy}
                  className="px-4 py-2 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Save & Rename Copy
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeDoc.pages.map((pg, idx) => (
                <div
                  key={pg.id}
                  className="p-4 rounded-xl border border-slate-200 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs font-mono text-slate-500 mb-1">
                      <span>Page {idx + 1}</span>
                      <span>Rotation: {pg.rotation}°</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">{pg.heading}</p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleRotatePage(idx, 90)}
                      className="px-2.5 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5" /> +90°
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleReorderPage(idx, -1)}
                        disabled={idx === 0}
                        className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                        aria-label="Move earlier"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReorderPage(idx, 1)}
                        disabled={idx === activeDoc.pages.length - 1}
                        className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                        aria-label="Move later"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 6. AES-256 PROTECT & UNLOCK */}
        {activeTool === 'security' && activeDoc && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-4">
              <h2 className="text-base font-bold font-display text-slate-900">
                AES-256 Encryption & Password Removal
              </h2>
              <p className="text-xs text-slate-600">
                Uses <code className="font-mono">StandardProtectionPolicy</code> (256-bit AES) directly in local RAM. Passwords never leave the device.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    User Open Password
                  </label>
                  <input
                    type="password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs font-mono border border-slate-200 rounded-lg outline-none focus:border-[#0F4C5C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Owner Permissions Password
                  </label>
                  <input
                    type="password"
                    value={ownerPasswordInput}
                    onChange={(e) => setOwnerPasswordInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs font-mono border border-slate-200 rounded-lg outline-none focus:border-[#0F4C5C]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => handleSecurityAction('lock')}
                  className="px-4 py-2.5 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" /> Encrypt & Rename
                </button>
                <button
                  type="button"
                  onClick={() => handleSecurityAction('unlock')}
                  className="px-4 py-2.5 rounded-lg border border-slate-200 text-slate-800 text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5" /> Unlock & Rename
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <p className="font-semibold text-slate-900">Current Security State</p>
              <p className="text-slate-600">
                File: <span className="font-mono text-slate-900">{activeDoc.name}</span>
              </p>
              <p className="text-slate-600">
                Encryption:{' '}
                <span className="font-semibold text-[#0F4C5C]">
                  {activeDoc.isPasswordProtected ? 'AES-256 Password Locked' : 'Unencrypted Standard PDF'}
                </span>
              </p>
            </div>
          </div>
        )}

        {/* 7. WATERMARK & PAGE NUMBERS */}
        {activeTool === 'watermark' && activeDoc && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-4">
              <h2 className="text-base font-bold font-display text-slate-900">
                Custom Watermark & Automatic Page Numbering
              </h2>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Diagonal Watermark Text
                </label>
                <input
                  type="text"
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  placeholder="e.g. CONFIDENTIAL, DRAFT, COPY"
                  className="w-full px-3.5 py-2.5 text-xs font-mono border border-slate-200 rounded-lg outline-none focus:border-[#0F4C5C]"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 font-medium">Watermark Opacity</span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {Math.round(watermarkOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.08}
                  max={0.6}
                  step={0.02}
                  value={watermarkOpacity}
                  onChange={(e) => setWatermarkOpacity(parseFloat(e.target.value))}
                  className="w-full accent-[#0F4C5C] cursor-pointer"
                />
              </div>
              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enablePageNums}
                  onChange={(e) => setEnablePageNums(e.target.checked)}
                  className="accent-[#0F4C5C] w-4 h-4"
                />
                Stamp automatic footer numbering ("Page X of Y") across all pages
              </label>
              <button
                type="button"
                onClick={handleApplyWatermark}
                className="px-5 py-2.5 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#0B3B48] flex items-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4" /> Apply & Rename PDF
              </button>
            </div>

            <div className="lg:col-span-5">
              <div className="relative bg-white border border-slate-300 rounded-xl p-6 min-h-[250px] flex flex-col justify-between overflow-hidden shadow-xs">
                <div className="space-y-2">
                  <div className="h-2.5 w-2/3 bg-slate-800 rounded-xs" />
                  <div className="h-1.5 w-full bg-slate-200 rounded-xs" />
                  <div className="h-1.5 w-11/12 bg-slate-200 rounded-xs" />
                  <div className="h-1.5 w-4/5 bg-slate-200 rounded-xs" />
                </div>
                {watermarkText.trim() && (
                  <div
                    className="pointer-events-none absolute inset-0 flex items-center justify-center"
                    style={{ opacity: watermarkOpacity }}
                  >
                    <span className="text-2xl font-extrabold tracking-widest text-red-700 -rotate-35">
                      {watermarkText}
                    </span>
                  </div>
                )}
                <div className="text-center text-[10px] font-mono text-slate-400 pt-6">
                  {enablePageNums ? `Page 1 of ${activeDoc.pages.length}` : ''}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
