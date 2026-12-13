using System.Security.Cryptography;
using System.Windows;
using System.Windows.Input;

namespace UniversalKnowledgeHub.DscSigner.Views;

/// <summary>
/// Secure PIN entry dialog. Captures PIN only as a short-lived char[] that the caller
/// must immediately zeroize in a finally block using CryptographicOperations.ZeroMemory / Array.Clear.
/// </summary>
public partial class PinEntryDialog : Window
{
    public char[]? EnteredPinChars { get; private set; }

    public PinEntryDialog(string holderName, string tokenLabel, string? priorError = null)
    {
        InitializeComponent();
        TokenSummaryText.Text = $"Certificate: {holderName}\nUSB Token Provider: {tokenLabel}";
        if (!string.IsNullOrWhiteSpace(priorError))
        {
            ErrorBanner.Text = priorError;
            ErrorBanner.Visibility = Visibility.Visible;
        }
        Loaded += (_, _) => PinPasswordBox.Focus();
    }

    private void Confirm_Click(object sender, RoutedEventArgs e)
    {
        SubmitPin();
    }

    private void PinPasswordBox_KeyDown(object sender, KeyEventArgs e)
    {
        if (e.Key == Key.Enter)
        {
            SubmitPin();
        }
    }

    private void SubmitPin()
    {
        string raw = PinPasswordBox.Password;
        if (string.IsNullOrWhiteSpace(raw))
        {
            ErrorBanner.Text = "Please enter your USB DSC Token PIN.";
            ErrorBanner.Visibility = Visibility.Visible;
            return;
        }

        EnteredPinChars = raw.ToCharArray();
        PinPasswordBox.Clear();
        DialogResult = true;
        Close();
    }

    private void Cancel_Click(object sender, RoutedEventArgs e)
    {
        PinPasswordBox.Clear();
        if (EnteredPinChars is not null)
        {
            Array.Clear(EnteredPinChars, 0, EnteredPinChars.Length);
            EnteredPinChars = null;
        }
        DialogResult = false;
        Close();
    }
}
