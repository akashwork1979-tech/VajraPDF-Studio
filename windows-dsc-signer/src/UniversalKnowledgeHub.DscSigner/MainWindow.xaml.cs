using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media.Imaging;
using Microsoft.Win32;
using UniversalKnowledgeHub.DscSigner.Models;
using UniversalKnowledgeHub.DscSigner.Services;
using UniversalKnowledgeHub.DscSigner.Views;
using Windows.Data.Pdf;
using Windows.Storage;
using Windows.Storage.Streams;

namespace UniversalKnowledgeHub.DscSigner;

public partial class MainWindow : Window
{
    private readonly UsbTokenWatcherService _usbWatcher = new();
    private readonly CapiCngCertificateService _capiService = new();
    private readonly Pkcs11TokenService _pkcs11Service = new();
    private readonly PadesPdfSigningService _signingService;
    private readonly PdfSignatureVerificationService _verificationService = new();
    private readonly LocalAndroidTransferService _transferService = new();

    private string? _loadedPdfPath;
    private string? _lastSignedPdfPath;
    private string? _customMiddlewareDll;
    private uint _loadedPdfPageCount;

    public MainWindow()
    {
        InitializeComponent();
        _signingService = new PadesPdfSigningService(_capiService, _pkcs11Service);

        _usbWatcher.TokenHardwareChanged += (_, msg) =>
        {
            Dispatcher.Invoke(() =>
            {
                UsbStatusText.Text = msg;
                RefreshHardwareTokensAndCerts();
            });
        };

        Loaded += (_, _) =>
        {
            _usbWatcher.StartWatching();
            RefreshHardwareTokensAndCerts();
        };

        Closed += (_, _) =>
        {
            _usbWatcher.Dispose();
            _transferService.Dispose();
        };
    }

    private void RefreshTokens_Click(object sender, RoutedEventArgs e)
    {
        RefreshHardwareTokensAndCerts();
    }

    private void BrowseMiddlewareDll_Click(object sender, RoutedEventArgs e)
    {
        var dlg = new OpenFileDialog
        {
            Title = "Select Authorized Vendor PKCS#11 Middleware DLL",
            Filter = "PKCS#11 Middleware DLL (*.dll)|*.dll",
            InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.System)
        };

        if (dlg.ShowDialog() == true)
        {
            _customMiddlewareDll = dlg.FileName;
            RefreshHardwareTokensAndCerts();
        }
    }

    private void RefreshHardwareTokensAndCerts()
    {
        try
        {
            IReadOnlyList<string> smartCardReaders = _usbWatcher.GetConnectedSmartCardReaders();
            IReadOnlyList<DscCertificateInfo> capiCerts = _capiService.DiscoverHardwareCertificates();
            var (pkcs11Tokens, pkcs11Certs) = _pkcs11Service.ProbeConnectedTokens(_customMiddlewareDll);

            var allCerts = new List<DscCertificateInfo>();
            allCerts.AddRange(capiCerts);
            foreach (var pCert in pkcs11Certs)
            {
                if (!allCerts.Any(c => string.Equals(c.Thumbprint, pCert.Thumbprint, StringComparison.OrdinalIgnoreCase)))
                {
                    allCerts.Add(pCert);
                }
            }

            CertificateListBox.ItemsSource = allCerts;
            TokenDiagnosticsGrid.ItemsSource = pkcs11Tokens;

            if (allCerts.Count > 0)
            {
                CertificateListBox.SelectedIndex = 0;
                UsbStatusText.Text =
                    $"Detected {allCerts.Count} hardware USB DSC certificate(s) across {smartCardReaders.Count} smart-card reader(s).";
            }
            else if (smartCardReaders.Count > 0)
            {
                UsbStatusText.Text =
                    $"Smart-card reader detected ({smartCardReaders[0]}), but no compatible DSC certificate found. Verify vendor driver/middleware.";
            }
            else
            {
                UsbStatusText.Text =
                    "No USB DSC Token detected. Plug your USB DSC token into a Windows USB port and install its authorized middleware.";
            }
        }
        catch (Exception ex)
        {
            UsbStatusText.Text = $"Token detection error: {ex.Message}";
        }
    }

    private void CertificateListBox_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (CertificateListBox.SelectedItem is not DscCertificateInfo cert)
        {
            SelectedCertDetailsText.Text = "No DSC certificate selected.";
            return;
        }

        SignerNameInput.Text = cert.HolderName;
        SelectedCertDetailsText.Text =
            $"Holder:   {cert.HolderName}\n" +
            $"Issuer:   {cert.IssuerName}\n" +
            $"Serial:   {cert.SerialNumber}\n" +
            $"Validity: {cert.ValidityPeriodDisplay}\n" +
            $"Expiry:   {cert.ExpiryDateDisplay}\n" +
            $"Type:     {cert.CertificateType}\n" +
            $"Provider: {cert.ProviderType} ({cert.TokenLabel})\n" +
            $"Status:   {cert.CertificateStatus}\n" +
            $"Chain:    {string.Join(" -> ", cert.CertificateChain)}";
    }

    private async void OpenPdf_Click(object sender, RoutedEventArgs e)
    {
        var dlg = new OpenFileDialog
        {
            Title = "Select PDF Document to Sign",
            Filter = "PDF Documents (*.pdf)|*.pdf"
        };

        if (dlg.ShowDialog() != true) return;

        _loadedPdfPath = dlg.FileName;
        await RenderPdfPreviewPageAsync(_loadedPdfPath, 1);
    }

    private async void PageNumberBox_TextChanged(object sender, TextChangedEventArgs e)
    {
        if (string.IsNullOrWhiteSpace(_loadedPdfPath)) return;
        if (int.TryParse(PageNumberBox.Text, out int page) && page >= 1)
        {
            await RenderPdfPreviewPageAsync(_loadedPdfPath, page);
        }
    }

    private async Task RenderPdfPreviewPageAsync(string pdfPath, int oneBasedPage)
    {
        try
        {
            StorageFile storageFile = await StorageFile.GetFileFromPathAsync(pdfPath);
            PdfDocument pdfDoc = await PdfDocument.LoadFromFileAsync(storageFile);
            _loadedPdfPageCount = pdfDoc.PageCount;

            uint safeIndex = (uint)Math.Clamp(oneBasedPage - 1, 0, (int)pdfDoc.PageCount - 1);
            using PdfPage page = pdfDoc.GetPage(safeIndex);
            using var stream = new InMemoryRandomAccessStream();
            await page.RenderToStreamAsync(stream);

            var bitmap = new BitmapImage();
            bitmap.BeginInit();
            bitmap.CacheOption = BitmapCacheOption.OnLoad;
            bitmap.StreamSource = stream.AsStreamForRead();
            bitmap.EndInit();
            bitmap.Freeze();

            PdfPreviewImage.Source = bitmap;
            LoadedPdfLabel.Text = $"{Path.GetFileName(pdfPath)} — Page {safeIndex + 1} of {_loadedPdfPageCount}";
        }
        catch (Exception ex)
        {
            LoadedPdfLabel.Text = $"Unable to render PDF preview: {ex.Message}";
        }
    }

    private void SignPdf_Click(object sender, RoutedEventArgs e)
    {
        if (string.IsNullOrWhiteSpace(_loadedPdfPath) || !File.Exists(_loadedPdfPath))
        {
            MessageBox.Show(this, "Please open a PDF document first.", "PDF Required", MessageBoxButton.OK, MessageBoxImage.Warning);
            return;
        }

        if (CertificateListBox.SelectedItem is not DscCertificateInfo selectedCert)
        {
            MessageBox.Show(
                this,
                "No valid hardware USB DSC certificate is selected. Insert your supported USB DSC token and click Refresh USB Tokens.",
                "USB DSC Token Required",
                MessageBoxButton.OK,
                MessageBoxImage.Warning);
            return;
        }

        if (!selectedCert.IsValidForSigning)
        {
            MessageBox.Show(
                this,
                $"Selected certificate cannot be used for signing: {selectedCert.CertificateStatus}",
                "Certificate Not Eligible",
                MessageBoxButton.OK,
                MessageBoxImage.Error);
            return;
        }

        var saveDlg = new SaveFileDialog
        {
            Title = "Save Digitally Signed PDF As (Original PDF Remains Unchanged)",
            Filter = "PDF Documents (*.pdf)|*.pdf",
            FileName = Path.GetFileNameWithoutExtension(_loadedPdfPath) + "_Signed_DSC.pdf"
        };

        if (saveDlg.ShowDialog() != true) return;

        // Secure PIN Authentication Dialog (never stored, zeroized in finally)
        var pinDialog = new PinEntryDialog(selectedCert.HolderName, selectedCert.TokenLabel)
        {
            Owner = this
        };

        if (pinDialog.ShowDialog() != true || pinDialog.EnteredPinChars is null)
        {
            return;
        }

        char[] pinChars = pinDialog.EnteredPinChars;
        try
        {
            int pageNo = int.TryParse(PageNumberBox.Text, out int p) ? Math.Max(1, p) : 1;
            float boxX = float.TryParse(BoxXInput.Text, out float x) ? x : 360f;
            float boxY = float.TryParse(BoxYInput.Text, out float y) ? y : 64f;
            float boxW = float.TryParse(BoxWidthInput.Text, out float w) ? w : 200f;
            float boxH = float.TryParse(BoxHeightInput.Text, out float h) ? h : 68f;

            var request = new PdfSignRequest
            {
                InputPdfPath = _loadedPdfPath,
                OutputPdfPath = saveDlg.FileName,
                Certificate = selectedCert,
                PageNumber = pageNo,
                BoxX = boxX,
                BoxY = boxY,
                BoxWidth = boxW,
                BoxHeight = boxH,
                SignerDisplayName = string.IsNullOrWhiteSpace(SignerNameInput.Text) ? selectedCert.HolderName : SignerNameInput.Text.Trim(),
                Reason = ReasonInput.Text.Trim(),
                Location = LocationInput.Text.Trim(),
                TimestampAuthorityUrl = string.IsNullOrWhiteSpace(TsaUrlInput.Text) ? null : TsaUrlInput.Text.Trim(),
                EmbedOcspAndCrl = EmbedOcspCrlCheck.IsChecked == true
            };

            _signingService.SignPdfWithUsbToken(request, pinChars);
            _lastSignedPdfPath = saveDlg.FileName;

            FooterMessageText.Text = $"Signed PDF saved: {Path.GetFileName(_lastSignedPdfPath)} · Ready for Adobe Acrobat Verification & Android Transfer.";

            // Automatically run cryptographic verification on the newly signed PDF
            var report = _verificationService.VerifyPdfSignatures(_lastSignedPdfPath);
            VerificationGrid.ItemsSource = report.Entries;
            VerificationSummaryText.Text = report.Summary;

            MessageBox.Show(
                this,
                $"PDF digitally signed successfully using hardware USB DSC token!\n\nSaved As: {_lastSignedPdfPath}\nVerification: {report.Summary}\n\nOpen in Adobe Acrobat Reader to confirm cryptographic trust, or switch to Tab 4 to transfer locally to your Android app.",
                "Digital Signature Complete",
                MessageBoxButton.OK,
                MessageBoxImage.Information);
        }
        catch (UnauthorizedAccessException pinEx)
        {
            MessageBox.Show(this, pinEx.Message, "USB Token PIN Error", MessageBoxButton.OK, MessageBoxImage.Error);
        }
        catch (Exception ex)
        {
            MessageBox.Show(this, $"Digital signing failed:\n{ex.Message}", "Signing Error", MessageBoxButton.OK, MessageBoxImage.Error);
        }
        finally
        {
            Array.Clear(pinChars, 0, pinChars.Length);
        }
    }

    private void VerifySignedPdf_Click(object sender, RoutedEventArgs e)
    {
        var dlg = new OpenFileDialog
        {
            Title = "Select Signed PDF to Verify",
            Filter = "PDF Documents (*.pdf)|*.pdf"
        };

        if (dlg.ShowDialog() != true) return;

        try
        {
            PdfVerificationReport report = _verificationService.VerifyPdfSignatures(dlg.FileName);
            VerificationGrid.ItemsSource = report.Entries;
            VerificationSummaryText.Text = report.Summary;
            FooterMessageText.Text = $"Verified {Path.GetFileName(dlg.FileName)}: {report.Summary}";
        }
        catch (Exception ex)
        {
            MessageBox.Show(this, $"Verification failed:\n{ex.Message}", "Verification Error", MessageBoxButton.OK, MessageBoxImage.Error);
        }
    }

    private void StartLocalTransfer_Click(object sender, RoutedEventArgs e)
    {
        string? targetPdf = _lastSignedPdfPath;
        if (string.IsNullOrWhiteSpace(targetPdf) || !File.Exists(targetPdf))
        {
            var dlg = new OpenFileDialog
            {
                Title = "Select Signed PDF to Transfer Locally to Android",
                Filter = "PDF Documents (*.pdf)|*.pdf"
            };
            if (dlg.ShowDialog() != true) return;
            targetPdf = dlg.FileName;
        }

        try
        {
            LocalTransferSessionInfo session = _transferService.StartLocalTransferSession(targetPdf);
            byte[] qrPng = _transferService.GenerateQrCodePng(session.TransferUrl);

            using var ms = new MemoryStream(qrPng);
            var qrBitmap = new BitmapImage();
            qrBitmap.BeginInit();
            qrBitmap.CacheOption = BitmapCacheOption.OnLoad;
            qrBitmap.StreamSource = ms;
            qrBitmap.EndInit();
            qrBitmap.Freeze();

            TransferQrImage.Source = qrBitmap;
            TransferStatusText.Text =
                $"ACTIVE LOCAL WI-FI TRANSFER SESSION (Zero Cloud)\n" +
                $"File: {session.FileName} ({session.FileSizeBytes / 1024} KB)\n" +
                $"Local LAN URL:\n{session.TransferUrl}\n\n" +
                $"Expires: {session.ExpiresAtUtc.ToLocalTime():HH:mm:ss}\n" +
                $"Open Universal Knowledge Hub / VajraPDF Studio on Android -> Receive from Windows DSC -> Enter or scan this local URL.";
        }
        catch (Exception ex)
        {
            MessageBox.Show(this, $"Could not start local LAN transfer:\n{ex.Message}", "Transfer Error", MessageBoxButton.OK, MessageBoxImage.Warning);
        }
    }

    private void StopLocalTransfer_Click(object sender, RoutedEventArgs e)
    {
        _transferService.StopSession();
        TransferQrImage.Source = null;
        TransferStatusText.Text = "Local transfer server stopped. No files are currently exposed on LAN.";
    }
}
