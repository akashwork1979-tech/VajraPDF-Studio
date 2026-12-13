# Universal Knowledge Hub – DSC Signing, Verification & Hardware Testing Manual

## 1. Step-by-Step PDF Digital Signing on Windows 10/11
1. **Insert USB DSC Token**: Plug your USB DSC token into your Windows PC. The header automatically detects USB hardware events via Windows PC/SC (`winscard.dll`) and WMI.
2. **Select Certificate**: Review Holder Name, Issuer, Serial Number, Validity Period, Expiry Date, Certificate Type, Chain, and Status in **Tab 1 (USB DSC Sign PDF)**.
3. **Open Original PDF**: Click **Open PDF** and verify the page preview rendered via Windows native `Windows.Data.Pdf`.
4. **Configure Signature Box**: Set Page Number, Position (`X`, `Y`), Box Size (`Width`, `Height`), Signer Name, Reason, Location, optional RFC 3161 TSA URL, and OCSP/CRL LTV option.
5. **Sign & Authenticate PIN**: Click **Sign PDF with USB DSC Token (Save As...)**, choose a new output filename (the original PDF is never overwritten), and enter your USB Token PIN in the secure PIN dialog.
   - Your PIN is verified directly inside the USB token hardware, zeroized from RAM immediately, and never saved or logged.
   - Wrong PINs show an explicit hardware error and respect the token's PIN retry counter.

---

## 2. PDF Signature Verification Guide (In-App & Adobe Acrobat Reader)
1. **In-App Verification (Tab 2)**: Click **Select & Verify Signed PDF** to inspect:
   - Signature Valid / Invalid (CMS SHA-256 cryptographic integrity)
   - Signer Name, Certificate Issuer & Serial
   - Signing Time & RFC 3161 Timestamp verification
   - Certificate Chain Trust & OCSP/CRL Revocation Status
   - Document Modification Status (detects any post-signing byte tampering)
2. **Adobe Acrobat Reader Verification**:
   - Open the saved `*_Signed_DSC.pdf` in Adobe Acrobat Reader DC.
   - Click the Signature Panel -> Confirm **"Signed and all signatures are valid"** and **"Document has not been modified since this signature was applied"**.
   - If you edit any byte or text in the signed PDF afterward, both Adobe Acrobat Reader and Tab 2 will report **Invalid / Modified**.

---

## 3. Secure Transfer to Android Universal Knowledge Hub App
1. **Local Wi-Fi QR Transfer (Zero Cloud)**: Open **Tab 4 (Transfer to Android App)** -> Click **Start Local Wi-Fi QR Transfer** -> Scan or enter the local `http://192.168.x.x:49321/...` one-time token link inside the Android app's **Receive from Windows DSC** sheet.
2. **USB Cable Transfer**: Copy the signed PDF from Windows Explorer to your Android phone's `Documents/` folder over USB MTP, then open it via **Open PDF** in the Android app.
3. **User-Selected File Share**: Share locally via Bluetooth, Nearby Share / Quick Share, or local SMB folder.

---

## 4. Final 8-Point Hardware Testing Checklist (Windows 10 & Windows 11)
- [ ] 1. USB DSC token inserted into USB port -> automatically detected in header and Tab 3.
- [ ] 2. Certificate Holder Name, Issuer, Serial, Validity, Expiry, Type, Chain, and Status appear accurately.
- [ ] 3. Valid PIN authenticates cleanly; wrong PIN displays clear error without locking via auto-retry.
- [ ] 4. Real PAdES/CMS SHA-256 cryptographic signature is applied using hardware private key (never exported).
- [ ] 5. Signed PDF saves via Save As while Original PDF remains byte-identical.
- [ ] 6. Signed PDF opens in Adobe Acrobat Reader and validates as cryptographically valid.
- [ ] 7. Modifying the signed PDF (e.g., altering a character in a binary editor) immediately triggers Invalid / Modified status in Tab 2 and Adobe Acrobat.
- [ ] 8. Connecting an unsupported token or missing driver clearly displays `DriverMissing` / `UnsupportedOrUnverified` error.
