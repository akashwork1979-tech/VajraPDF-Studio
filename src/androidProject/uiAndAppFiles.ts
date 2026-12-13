import { AndroidProjectFile } from './types';

import themeKt from '../../app/src/main/java/com/vajrapdf/studio/ui/theme/Theme.kt?raw';
import mainViewModelKt from '../../app/src/main/java/com/vajrapdf/studio/viewmodel/MainViewModel.kt?raw';
import homeScreenKt from '../../app/src/main/java/com/vajrapdf/studio/ui/screens/HomeScreen.kt?raw';
import pdfViewerScreenKt from '../../app/src/main/java/com/vajrapdf/studio/ui/screens/PdfViewerScreen.kt?raw';
import signatureStudioScreenKt from '../../app/src/main/java/com/vajrapdf/studio/ui/screens/SignatureStudioScreen.kt?raw';
import toolkitScreenKt from '../../app/src/main/java/com/vajrapdf/studio/ui/screens/ToolkitScreen.kt?raw';
import mainActivityKt from '../../app/src/main/java/com/vajrapdf/studio/MainActivity.kt?raw';

export const uiAndAppFiles: AndroidProjectFile[] = [
  {
    path: 'app/src/main/java/com/vajrapdf/studio/ui/theme/Theme.kt',
    language: 'kotlin',
    category: 'ViewModel & Theme',
    description: 'Material 3 Expressive Light/Dark color schemes with Android 12+ Dynamic Color support.',
    content: themeKt,
  },
  {
    path: 'app/src/main/java/com/vajrapdf/studio/viewmodel/MainViewModel.kt',
    language: 'kotlin',
    category: 'ViewModel & Theme',
    description: 'Central offline StateFlow ViewModel coordinating Full-Screen mode, Search, TTS, Custom KB Compression, In-Viewer quick edits, and Rename & Save staging.',
    content: mainViewModelKt,
  },
  {
    path: 'app/src/main/java/com/vajrapdf/studio/ui/screens/HomeScreen.kt',
    language: 'kotlin',
    category: 'Compose UI Screens',
    description: 'Material 3 Home Dashboard with SAF picker, Multi-Select Share & Merge bar, Recent PDFs, and Bookmarks.',
    content: homeScreenKt,
  },
  {
    path: 'app/src/main/java/com/vajrapdf/studio/ui/screens/PdfViewerScreen.kt',
    language: 'kotlin',
    category: 'Compose UI Screens',
    description: 'Full-Screen 100% PDF Reader with dedicated Page No. Go-to-Page dialog, individual feature buttons, and In-Viewer Quick Tools bottom sheet.',
    content: pdfViewerScreenKt,
  },
  {
    path: 'app/src/main/java/com/vajrapdf/studio/ui/screens/SignatureStudioScreen.kt',
    language: 'kotlin',
    category: 'Compose UI Screens',
    description: 'Complete E-Sign Studio (टोकन / सिग्नेचर): Draw Pad, Typed Stamp, PNG Gallery Import, and PKCS#12 (.pfx/.p12) Digital Certificate Signing.',
    content: signatureStudioScreenKt,
  },
  {
    path: 'app/src/main/java/com/vajrapdf/studio/ui/screens/ToolkitScreen.kt',
    language: 'kotlin',
    category: 'Compose UI Screens',
    description: 'Complete offline PDF Utility Toolkit UI with Custom KB Compress and Instant Rename & Save workflow.',
    content: toolkitScreenKt,
  },
  {
    path: 'app/src/main/java/com/vajrapdf/studio/MainActivity.kt',
    language: 'kotlin',
    category: 'Compose UI Screens',
    description: 'Edge-to-edge Material 3 host with Full-Screen NavBar hiding, global Rename & Save + Share dialog, and ACTION_VIEW PDF intent intake.',
    content: mainActivityKt,
  },
];
