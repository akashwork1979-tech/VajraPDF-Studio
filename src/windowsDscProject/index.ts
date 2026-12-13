import JSZip from 'jszip';

import readmeMd from '../../windows-dsc-signer/README.md?raw';
import csprojXml from '../../windows-dsc-signer/src/UniversalKnowledgeHub.DscSigner/UniversalKnowledgeHub.DscSigner.csproj?raw';
import dscModelsCs from '../../windows-dsc-signer/src/UniversalKnowledgeHub.DscSigner/Models/DscModels.cs?raw';
import usbWatcherCs from '../../windows-dsc-signer/src/UniversalKnowledgeHub.DscSigner/Services/UsbTokenWatcherService.cs?raw';
import capiCngCs from '../../windows-dsc-signer/src/UniversalKnowledgeHub.DscSigner/Services/CapiCngCertificateService.cs?raw';
import pkcs11Cs from '../../windows-dsc-signer/src/UniversalKnowledgeHub.DscSigner/Services/Pkcs11TokenService.cs?raw';
import padesSigningCs from '../../windows-dsc-signer/src/UniversalKnowledgeHub.DscSigner/Services/PadesPdfSigningService.cs?raw';
import verifyServiceCs from '../../windows-dsc-signer/src/UniversalKnowledgeHub.DscSigner/Services/PdfSignatureVerificationService.cs?raw';
import localTransferCs from '../../windows-dsc-signer/src/UniversalKnowledgeHub.DscSigner/Services/LocalAndroidTransferService.cs?raw';
import appXaml from '../../windows-dsc-signer/src/UniversalKnowledgeHub.DscSigner/App.xaml?raw';
import appXamlCs from '../../windows-dsc-signer/src/UniversalKnowledgeHub.DscSigner/App.xaml.cs?raw';
import pinDialogXaml from '../../windows-dsc-signer/src/UniversalKnowledgeHub.DscSigner/Views/PinEntryDialog.xaml?raw';
import pinDialogXamlCs from '../../windows-dsc-signer/src/UniversalKnowledgeHub.DscSigner/Views/PinEntryDialog.xaml.cs?raw';
import mainWindowXaml from '../../windows-dsc-signer/src/UniversalKnowledgeHub.DscSigner/MainWindow.xaml?raw';
import mainWindowXamlCs from '../../windows-dsc-signer/src/UniversalKnowledgeHub.DscSigner/MainWindow.xaml.cs?raw';
import innoSetupIss from '../../windows-dsc-signer/installer/UniversalKnowledgeHub-DSC-Setup.iss?raw';
import buildPs1 from '../../windows-dsc-signer/build-windows-release.ps1?raw';
import tokenGuideMd from '../../windows-dsc-signer/docs/TOKEN_DRIVER_AND_COMPATIBILITY_GUIDE.md?raw';
import manualMd from '../../windows-dsc-signer/docs/DSC_SIGNING_AND_VERIFICATION_MANUAL.md?raw';

export type WindowsProjectCategory =
  | 'Project & Installer'
  | 'USB Token & Crypto'
  | 'PAdES Sign & Verify'
  | 'WPF Desktop UI'
  | 'Guides & Manuals';

export interface WindowsProjectFile {
  path: string;
  language: string;
  category: WindowsProjectCategory;
  description: string;
  content: string;
}

export const allWindowsDscProjectFiles: WindowsProjectFile[] = [
  {
    path: 'README.md',
    language: 'markdown',
    category: 'Project & Installer',
    description: 'Windows 10/11 USB DSC Signer architecture overview, build prerequisites, and EXE installer workflow.',
    content: readmeMd,
  },
  {
    path: 'src/UniversalKnowledgeHub.DscSigner/UniversalKnowledgeHub.DscSigner.csproj',
    language: 'xml',
    category: 'Project & Installer',
    description: '.NET 8.0-windows10.0.19041.0 WPF project referencing iText 7, BouncyCastle, Pkcs11Interop, System.Management, and QRCoder.',
    content: csprojXml,
  },
  {
    path: 'installer/UniversalKnowledgeHub-DSC-Setup.iss',
    language: 'ini',
    category: 'Project & Installer',
    description: 'Inno Setup 6 script producing self-contained Windows 10/11 (win-x64) EXE installer with DLLs, manuals, and opt-in LAN rule.',
    content: innoSetupIss,
  },
  {
    path: 'build-windows-release.ps1',
    language: 'powershell',
    category: 'Project & Installer',
    description: 'One-command PowerShell release script to publish self-contained win-x64 binaries and build the EXE installer.',
    content: buildPs1,
  },
  {
    path: 'src/UniversalKnowledgeHub.DscSigner/Models/DscModels.cs',
    language: 'csharp',
    category: 'USB Token & Crypto',
    description: 'Models for USB DSC tokens, X.509 certificate metadata, PAdES signing requests, verification reports, and LAN transfer sessions.',
    content: dscModelsCs,
  },
  {
    path: 'src/UniversalKnowledgeHub.DscSigner/Services/UsbTokenWatcherService.cs',
    language: 'csharp',
    category: 'USB Token & Crypto',
    description: 'Real-time Windows 10/11 USB hot-plug monitor (WMI Win32_DeviceChangeEvent) + PC/SC Smart Card reader discovery (winscard.dll).',
    content: usbWatcherCs,
  },
  {
    path: 'src/UniversalKnowledgeHub.DscSigner/Services/CapiCngCertificateService.cs',
    language: 'csharp',
    category: 'USB Token & Crypto',
    description: 'Windows CAPI/CNG CurrentUser\\My hardware DSC discovery, non-exportable CngKey enforcement, and hardware digest signing.',
    content: capiCngCs,
  },
  {
    path: 'src/UniversalKnowledgeHub.DscSigner/Services/Pkcs11TokenService.cs',
    language: 'csharp',
    category: 'USB Token & Crypto',
    description: 'Native PKCS#11 middleware probe (ePass2003, ProxKey, WatchData, SafeNet, mToken), strict PIN retry-limit checks, and in-token C_Sign.',
    content: pkcs11Cs,
  },
  {
    path: 'src/UniversalKnowledgeHub.DscSigner/Services/PadesPdfSigningService.cs',
    language: 'csharp',
    category: 'PAdES Sign & Verify',
    description: 'PAdES/CMS SHA-256 PDF signing via iText 7 + BouncyCastle with append-mode multi-signature support, RFC 3161 TSA, and OCSP/CRL LTV.',
    content: padesSigningCs,
  },
  {
    path: 'src/UniversalKnowledgeHub.DscSigner/Services/PdfSignatureVerificationService.cs',
    language: 'csharp',
    category: 'PAdES Sign & Verify',
    description: 'Cryptographic PDF verification checking CMS integrity, document modification, Windows trust chain, RFC 3161 timestamp, and OCSP/CRL revocation.',
    content: verifyServiceCs,
  },
  {
    path: 'src/UniversalKnowledgeHub.DscSigner/Services/LocalAndroidTransferService.cs',
    language: 'csharp',
    category: 'PAdES Sign & Verify',
    description: 'Opt-in zero-cloud Local Wi-Fi QR transfer server with 24-byte random one-time token, constant-time validation, and 10-minute expiry.',
    content: localTransferCs,
  },
  {
    path: 'src/UniversalKnowledgeHub.DscSigner/MainWindow.xaml',
    language: 'xml',
    category: 'WPF Desktop UI',
    description: 'Windows 10/11 WPF desktop workspace: USB DSC Signing + Native PDF Preview, Verify Signature table, Token Diagnostics, and Android QR Transfer.',
    content: mainWindowXaml,
  },
  {
    path: 'src/UniversalKnowledgeHub.DscSigner/MainWindow.xaml.cs',
    language: 'csharp',
    category: 'WPF Desktop UI',
    description: 'WPF MainWindow controller coordinating live USB events, Windows.Data.Pdf preview, zeroized PIN signing, verification, and Android LAN transfer.',
    content: mainWindowXamlCs,
  },
  {
    path: 'src/UniversalKnowledgeHub.DscSigner/Views/PinEntryDialog.xaml',
    language: 'xml',
    category: 'WPF Desktop UI',
    description: 'Secure WPF PasswordBox PIN prompt warning about hardware token retry limits and zero PIN storage.',
    content: pinDialogXaml,
  },
  {
    path: 'src/UniversalKnowledgeHub.DscSigner/Views/PinEntryDialog.xaml.cs',
    language: 'csharp',
    category: 'WPF Desktop UI',
    description: 'PinEntryDialog code-behind immediately clearing PasswordBox and handing back a zeroizable char[].',
    content: pinDialogXamlCs,
  },
  {
    path: 'src/UniversalKnowledgeHub.DscSigner/App.xaml',
    language: 'xml',
    category: 'WPF Desktop UI',
    description: 'WPF application resource dictionary and startup window declaration.',
    content: appXaml,
  },
  {
    path: 'src/UniversalKnowledgeHub.DscSigner/App.xaml.cs',
    language: 'csharp',
    category: 'WPF Desktop UI',
    description: 'WPF Application code-behind entry class.',
    content: appXamlCs,
  },
  {
    path: 'docs/TOKEN_DRIVER_AND_COMPATIBILITY_GUIDE.md',
    language: 'markdown',
    category: 'Guides & Manuals',
    description: 'Authorized Windows 10/11 USB DSC token driver/middleware installation instructions and honest compatibility probe policy.',
    content: tokenGuideMd,
  },
  {
    path: 'docs/DSC_SIGNING_AND_VERIFICATION_MANUAL.md',
    language: 'markdown',
    category: 'Guides & Manuals',
    description: 'Complete DSC signing user manual, Adobe Acrobat Reader verification guide, Android transfer options, and 8-point hardware test checklist.',
    content: manualMd,
  },
];

export async function downloadWindowsDscProjectZip(): Promise<number> {
  const zip = new JSZip();
  const rootFolder = zip.folder('UniversalKnowledgeHub-Windows-DSC-Signer');
  if (!rootFolder) {
    throw new Error('Failed to initialize Windows DSC ZIP archive folder.');
  }

  for (const file of allWindowsDscProjectFiles) {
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
  anchor.download = 'UniversalKnowledgeHub-Windows-DSC-Signer.zip';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 4000);

  return allWindowsDscProjectFiles.length;
}
