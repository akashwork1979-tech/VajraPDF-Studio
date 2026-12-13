import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, Monitor, Search, Smartphone } from 'lucide-react';
import {
  AndroidProjectFile,
  ProjectFileCategory,
  allAndroidProjectFiles,
} from '../../androidProject';
import {
  WindowsProjectCategory,
  WindowsProjectFile,
  allWindowsDscProjectFiles,
} from '../../windowsDscProject';

export type SourcePlatform = 'android' | 'windows';

interface SourceCodeExplorerProps {
  platform: SourcePlatform;
  onSelectPlatform: (platform: SourcePlatform) => void;
  selectedPath: string;
  onSelectPath: (path: string) => void;
  onDownloadAndroidZip: () => void;
  onDownloadWindowsZip: () => void;
  isZippingAndroid: boolean;
  isZippingWindows: boolean;
}

const ANDROID_CATEGORIES: ('All' | ProjectFileCategory)[] = [
  'All',
  'Build & Gradle',
  'Manifest & Resources',
  'Data & Storage',
  'PDF & Crypto Engines',
  'ViewModel & Theme',
  'Compose UI Screens',
];

const WINDOWS_CATEGORIES: ('All' | WindowsProjectCategory)[] = [
  'All',
  'Project & Installer',
  'USB Token & Crypto',
  'PAdES Sign & Verify',
  'WPF Desktop UI',
  'Guides & Manuals',
];

export const SourceCodeExplorer: React.FC<SourceCodeExplorerProps> = ({
  platform,
  onSelectPlatform,
  selectedPath,
  onSelectPath,
  onDownloadAndroidZip,
  onDownloadWindowsZip,
  isZippingAndroid,
  isZippingWindows,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const activeCatalog: (AndroidProjectFile | WindowsProjectFile)[] =
    platform === 'android' ? allAndroidProjectFiles : allWindowsDscProjectFiles;

  const categories = platform === 'android' ? ANDROID_CATEGORIES : WINDOWS_CATEGORIES;

  const handlePlatformSwitch = (next: SourcePlatform) => {
    onSelectPlatform(next);
    setCategory('All');
    setSearch('');
    const firstFile =
      next === 'android' ? allAndroidProjectFiles[0] : allWindowsDscProjectFiles[0];
    if (firstFile) onSelectPath(firstFile.path);
  };

  const filteredFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeCatalog.filter((file) => {
      const catOk = category === 'All' || file.category === category;
      const queryOk =
        !q ||
        file.path.toLowerCase().includes(q) ||
        file.description.toLowerCase().includes(q) ||
        file.content.toLowerCase().includes(q);
      return catOk && queryOk;
    });
  }, [activeCatalog, search, category]);

  const activeFile = useMemo(
    () =>
      activeCatalog.find((f) => f.path === selectedPath) ??
      filteredFiles[0] ??
      activeCatalog[0],
    [activeCatalog, selectedPath, filteredFiles]
  );

  const lines = useMemo(() => activeFile.content.split('\n'), [activeFile]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedPath(activeFile.path);
      setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Ignore clipboard permission failures in restricted iframes
    }
  };

  return (
    <div className="space-y-5">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold font-display text-slate-900 tracking-tight">
            {platform === 'android'
              ? 'Android Studio Project Source Explorer'
              : 'Windows USB DSC Signer (.NET 8) Source Explorer'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {platform === 'android'
              ? `${allAndroidProjectFiles.length} complete Kotlin, Jetpack Compose, Gradle, ProGuard, and XML files ready for Android Studio.`
              : `${allWindowsDscProjectFiles.length} complete C#/.NET 8 WPF, Windows CAPI/CNG, PKCS#11, iText 7 PAdES, Inno Setup EXE Installer, and documentation files.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => handlePlatformSwitch('android')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                platform === 'android'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              Android ({allAndroidProjectFiles.length})
            </button>
            <button
              type="button"
              onClick={() => handlePlatformSwitch('windows')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                platform === 'windows'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              Windows DSC ({allWindowsDscProjectFiles.length})
            </button>
          </div>

          <button
            type="button"
            onClick={platform === 'android' ? onDownloadAndroidZip : onDownloadWindowsZip}
            disabled={platform === 'android' ? isZippingAndroid : isZippingWindows}
            className="px-4 py-2 rounded-lg bg-[#0F4C5C] text-white text-xs font-semibold hover:bg-[#0B3B48] transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            {platform === 'android'
              ? isZippingAndroid
                ? 'Packaging...'
                : 'Download Android ZIP'
              : isZippingWindows
                ? 'Packaging...'
                : 'Download Windows DSC ZIP'}
          </button>
        </div>
      </div>

      {/* Category Filters */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category === cat
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Split-Pane IDE Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 border border-slate-200 rounded-2xl overflow-hidden bg-white min-h-[640px]">
        {/* Left File Tree */}
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col max-h-[300px] lg:max-h-[700px]">
          <div className="p-3 border-b border-slate-200 bg-slate-50/70">
            <div className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-lg">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  platform === 'android'
                    ? 'Search Kotlin/Gradle files...'
                    : 'Search C#/XAML/PKCS#11/Inno files...'
                }
                className="w-full text-xs outline-none bg-transparent"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto studio-scroll divide-y divide-slate-100">
            {filteredFiles.map((file) => {
              const selected = file.path === activeFile.path;
              const shortName = file.path.split('/').pop() ?? file.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => onSelectPath(file.path)}
                  className={`w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer ${
                    selected ? 'bg-teal-50/80 text-[#0F4C5C]' : 'hover:bg-slate-50 text-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    <span className="text-xs font-mono font-semibold truncate">{shortName}</span>
                  </div>
                  <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5 pl-5">
                    {file.path}
                  </p>
                </button>
              );
            })}
            {filteredFiles.length === 0 && (
              <p className="p-6 text-xs text-slate-500 text-center">No matching files found.</p>
            )}
          </div>
        </aside>

        {/* Right Code Viewer */}
        <div className="lg:col-span-8 flex flex-col bg-[#0F172A] text-slate-100 max-h-[700px]">
          <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-slate-800 bg-[#131D31]">
            <div className="min-w-0">
              <p className="text-xs font-mono font-semibold text-slate-100 truncate">
                {activeFile.path}
              </p>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                {activeFile.description} · {lines.length} lines
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedPath === activeFile.path ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" /> Copy File
                </>
              )}
            </button>
          </div>

          <div className="flex-1 overflow-auto studio-scroll p-4 font-mono text-[12px] leading-relaxed">
            <table className="w-full border-collapse">
              <tbody>
                {lines.map((line, i) => (
                  <tr key={i} className="hover:bg-slate-800/40">
                    <td className="select-none pr-4 text-right text-slate-500 tabular-nums align-top w-10">
                      {i + 1}
                    </td>
                    <td className="whitespace-pre text-slate-100">{line || ' '}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
