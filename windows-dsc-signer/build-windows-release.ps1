<#
.SYNOPSIS
    Builds the self-contained Windows 10/11 (win-x64) Universal Knowledge Hub USB DSC Signer
    and compiles the Inno Setup EXE Installer.
.REQUIREMENTS
    - Windows 10 (2004+) or Windows 11 (64-bit)
    - .NET 8.0 SDK (https://dotnet.microsoft.com/download/dotnet/8.0)
    - Inno Setup 6 (optional, for compiling the .exe installer)
#>

$ErrorActionPreference = "Stop"

$ProjectPath = Join-Path $PSScriptRoot "src\UniversalKnowledgeHub.DscSigner\UniversalKnowledgeHub.DscSigner.csproj"
$PublishDir  = Join-Path $PSScriptRoot "publish\win-x64"
$IssScript   = Join-Path $PSScriptRoot "installer\UniversalKnowledgeHub-DSC-Setup.iss"

Write-Host "==> Restoring NuGet packages & publishing self-contained win-x64 Desktop App..." -ForegroundColor Cyan
dotnet publish $ProjectPath `
    -c Release `
    -r win-x64 `
    --self-contained true `
    -o $PublishDir

Write-Host "==> Publish succeeded at: $PublishDir" -ForegroundColor Green

$InnoCompiler = "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe"
if (Test-Path $InnoCompiler) {
    Write-Host "==> Compiling Windows EXE Installer via Inno Setup 6..." -ForegroundColor Cyan
    & $InnoCompiler $IssScript
    Write-Host "==> EXE Installer generated inside .\dist-installer\" -ForegroundColor Green
} else {
    Write-Host "Inno Setup 6 not found at $InnoCompiler." -ForegroundColor Yellow
    Write-Host "Install Inno Setup 6 from https://jrsoftware.org/isdl.php and re-run this script to generate the .exe installer."
}
