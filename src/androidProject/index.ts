import JSZip from 'jszip';
import { gradleAndManifestFiles } from './gradleAndManifestFiles';
import { dataAndEngineFiles } from './dataAndEngineFiles';
import { uiAndAppFiles } from './uiAndAppFiles';
import { AndroidProjectFile } from './types';

export * from './types';

export const allAndroidProjectFiles: AndroidProjectFile[] = [
  ...gradleAndManifestFiles,
  ...dataAndEngineFiles,
  ...uiAndAppFiles,
];

export async function downloadAndroidProjectZip(): Promise<number> {
  const zip = new JSZip();
  const rootFolder = zip.folder('VajraPDFStudio');
  if (!rootFolder) {
    throw new Error('Failed to initialize ZIP archive folder.');
  }

  for (const file of allAndroidProjectFiles) {
    rootFolder.file(file.path, file.content);
  }

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'VajraPDF-Studio-Android.zip';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 4000);

  return allAndroidProjectFiles.length;
}
