; Inno Setup 6 Script for Universal Knowledge Hub – Windows USB DSC Signer
; Produces a signed-ready Windows 10/11 (x64) EXE Installer bundling all required DLLs & .NET 8 Runtime

#define MyAppName "Universal Knowledge Hub - Windows USB DSC Signer"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "Universal Knowledge Hub"
#define MyAppExeName "UniversalKnowledgeHub.DscSigner.exe"

[Setup]
AppId={{8D64E9F2-47A1-4F22-9E11-A7245B12C901}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\UniversalKnowledgeHub\DscSigner
DefaultGroupName=Universal Knowledge Hub
DisableProgramGroupPage=yes
OutputDir=..\dist-installer
OutputBaseFilename=UniversalKnowledgeHub-DSC-Signer-Setup-v{#MyAppVersion}-win-x64
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.19041
PrivilegesRequired=admin
UninstallDisplayIcon={app}\{#MyAppExeName}

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a Desktop shortcut"; GroupDescription: "Additional icons:"
Name: "firewallrule"; Description: "Allow opt-in Local Wi-Fi PDF transfer to Android (Private LAN port 49321)"; GroupDescription: "Android Ecosystem Integration:"; Flags: unchecked

[Files]
; Self-contained .NET 8 win-x64 output (EXE + iText7 + BouncyCastle + Pkcs11Interop + QRCoder + Runtime DLLs)
Source: "..\publish\win-x64\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
; Documentation & Compatibility Manuals
Source: "..\docs\TOKEN_DRIVER_AND_COMPATIBILITY_GUIDE.md"; DestDir: "{app}\docs"; Flags: ignoreversion
Source: "..\docs\DSC_SIGNING_AND_VERIFICATION_MANUAL.md"; DestDir: "{app}\docs"; Flags: ignoreversion

[Icons]
Name: "{group}\Universal Knowledge Hub DSC Signer"; Filename: "{app}\{#MyAppExeName}"
Name: "{group}\Token Driver & Compatibility Guide"; Filename: "{app}\docs\TOKEN_DRIVER_AND_COMPATIBILITY_GUIDE.md"
Name: "{autodesktop}\UKH Windows DSC Signer"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "netsh"; Parameters: "advfirewall firewall add rule name=""UKH Local Android PDF Transfer"" dir=in action=allow protocol=TCP localport=49321 profile=private"; Flags: runhidden; Tasks: firewallrule
Filename: "{app}\{#MyAppExeName}"; Description: "Launch Universal Knowledge Hub Windows DSC Signer"; Flags: nowait postinstall skipifsilent

[UninstallRun]
Filename: "netsh"; Parameters: "advfirewall firewall delete rule name=""UKH Local Android PDF Transfer"""; Flags: runhidden; RunOnceId: "RemoveUkhFirewallRule"
