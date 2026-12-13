import { AndroidProjectFile } from './types';

import vajraPdfApplicationKt from '../../app/src/main/java/com/vajrapdf/studio/VajraPdfApplication.kt?raw';
import entitiesKt from '../../app/src/main/java/com/vajrapdf/studio/data/local/Entities.kt?raw';
import daosKt from '../../app/src/main/java/com/vajrapdf/studio/data/local/Daos.kt?raw';
import appDatabaseKt from '../../app/src/main/java/com/vajrapdf/studio/data/local/AppDatabase.kt?raw';
import userPreferencesRepositoryKt from '../../app/src/main/java/com/vajrapdf/studio/data/local/UserPreferencesRepository.kt?raw';
import pdfRenderEngineKt from '../../app/src/main/java/com/vajrapdf/studio/data/pdf/PdfRenderEngine.kt?raw';
import pdfTextSearchEngineKt from '../../app/src/main/java/com/vajrapdf/studio/data/pdf/PdfTextSearchEngine.kt?raw';
import pdfTtsManagerKt from '../../app/src/main/java/com/vajrapdf/studio/data/pdf/PdfTtsManager.kt?raw';
import pdfSignatureEngineKt from '../../app/src/main/java/com/vajrapdf/studio/data/pdf/PdfSignatureEngine.kt?raw';
import pdfToolkitRepositoryKt from '../../app/src/main/java/com/vajrapdf/studio/data/pdf/PdfToolkitRepository.kt?raw';
import windowsDscTransferClientKt from '../../app/src/main/java/com/vajrapdf/studio/data/pdf/WindowsDscTransferClient.kt?raw';

export const dataAndEngineFiles: AndroidProjectFile[] = [
  {
    path: 'app/src/main/java/com/vajrapdf/studio/VajraPdfApplication.kt',
    language: 'kotlin',
    category: 'Data & Storage',
    description: 'Application entry point initializing PDFBoxResourceLoader, Room database, DataStore, and offline repositories.',
    content: vajraPdfApplicationKt,
  },
  {
    path: 'app/src/main/java/com/vajrapdf/studio/data/local/Entities.kt',
    language: 'kotlin',
    category: 'Data & Storage',
    description: 'Room entities for Recent PDFs, Bookmarks, and Local Saved Signatures.',
    content: entitiesKt,
  },
  {
    path: 'app/src/main/java/com/vajrapdf/studio/data/local/Daos.kt',
    language: 'kotlin',
    category: 'Data & Storage',
    description: 'Room Data Access Objects with reactive Flow queries for Recents, Bookmarks, and Signatures.',
    content: daosKt,
  },
  {
    path: 'app/src/main/java/com/vajrapdf/studio/data/local/AppDatabase.kt',
    language: 'kotlin',
    category: 'Data & Storage',
    description: 'Thread-safe Room database singleton stored privately on device.',
    content: appDatabaseKt,
  },
  {
    path: 'app/src/main/java/com/vajrapdf/studio/data/local/UserPreferencesRepository.kt',
    language: 'kotlin',
    category: 'Data & Storage',
    description: 'Jetpack DataStore preferences for Reading Mode, Scroll Orientation, Fit Mode, and TTS Language/Speed.',
    content: userPreferencesRepositoryKt,
  },
  {
    path: 'app/src/main/java/com/vajrapdf/studio/data/pdf/PdfRenderEngine.kt',
    language: 'kotlin',
    category: 'PDF & Crypto Engines',
    description: 'Mutex-synchronized Android PdfRenderer wrapper with LRU bitmap cache and high-resolution zoom rendering.',
    content: pdfRenderEngineKt,
  },
  {
    path: 'app/src/main/java/com/vajrapdf/studio/data/pdf/PdfTextSearchEngine.kt',
    language: 'kotlin',
    category: 'PDF & Crypto Engines',
    description: 'Offline full-text indexing, search match navigation, per-page TTS extraction, and PDF Table of Contents (Outline) parser.',
    content: pdfTextSearchEngineKt,
  },
  {
    path: 'app/src/main/java/com/vajrapdf/studio/data/pdf/PdfTtsManager.kt',
    language: 'kotlin',
    category: 'PDF & Crypto Engines',
    description: 'Native Android TextToSpeech audio reader supporting English & Hindi voices with chunked playback and speed control.',
    content: pdfTtsManagerKt,
  },
  {
    path: 'app/src/main/java/com/vajrapdf/studio/data/pdf/PdfSignatureEngine.kt',
    language: 'kotlin',
    category: 'PDF & Crypto Engines',
    description: 'Visual Bitmap/Stamp signature embedding plus cryptographic PKCS#12 (.pfx/.p12) X.509 digital signature signing via BouncyCastle & PdfBox saveIncremental.',
    content: pdfSignatureEngineKt,
  },
  {
    path: 'app/src/main/java/com/vajrapdf/studio/data/pdf/PdfToolkitRepository.kt',
    language: 'kotlin',
    category: 'PDF & Crypto Engines',
    description: 'Offline PDF utilities: Merge, Split/Extract, Image↔PDF, Rotate/Reorder, Custom Target KB Compress, AES-256 Protect/Unlock, Watermark & FileProvider Share.',
    content: pdfToolkitRepositoryKt,
  },
  {
    path: 'app/src/main/java/com/vajrapdf/studio/data/pdf/WindowsDscTransferClient.kt',
    language: 'kotlin',
    category: 'PDF & Crypto Engines',
    description: 'Companion private-LAN transfer receiver to import Windows USB-DSC-signed PDFs over local Wi-Fi with zero cloud upload.',
    content: windowsDscTransferClientKt,
  },
];
