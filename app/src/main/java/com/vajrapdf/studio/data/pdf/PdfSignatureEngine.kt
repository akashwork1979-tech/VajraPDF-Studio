package com.vajrapdf.studio.data.pdf

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.net.Uri
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.pdmodel.PDPageContentStream
import com.tom_roush.pdfbox.pdmodel.graphics.image.LosslessFactory
import com.tom_roush.pdfbox.pdmodel.interactive.digitalsignature.PDSignature
import com.tom_roush.pdfbox.pdmodel.interactive.digitalsignature.SignatureInterface
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.bouncycastle.cert.jcajce.JcaCertStore
import org.bouncycastle.cms.CMSProcessableByteArray
import org.bouncycastle.cms.CMSSignedDataGenerator
import org.bouncycastle.cms.jcajce.JcaSignerInfoGeneratorBuilder
import org.bouncycastle.operator.jcajce.JcaContentSignerBuilder
import org.bouncycastle.operator.jcajce.JcaDigestCalculatorProviderBuilder
import java.io.File
import java.io.InputStream
import java.security.KeyStore
import java.security.PrivateKey
import java.security.cert.Certificate
import java.security.cert.X509Certificate
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

data class SignaturePlacement(
    val pageIndex: Int,
    val xRatio: Float,      // 0f..1f from left
    val yRatio: Float,      // 0f..1f from top
    val widthRatio: Float,  // 0.1f..0.7f of page width
    val heightRatio: Float  // 0.05f..0.35f of page height
)

data class Pkcs12CertificateInfo(
    val alias: String,
    val subjectCn: String,
    val issuerCn: String,
    val serialNumberHex: String,
    val validUntilFormatted: String
)

class PdfSignatureEngine(private val context: Context) {

    /**
     * Stamps any drawn, typed, or gallery PNG signature bitmap onto the chosen PDF page.
     */
    suspend fun applyVisualSignature(
        inputPdfUri: Uri,
        outputPdfUri: Uri,
        signatureBitmap: Bitmap,
        placement: SignaturePlacement
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            context.contentResolver.openInputStream(inputPdfUri)?.use { input ->
                PDDocument.load(input).use { doc ->
                    val pageIndex = placement.pageIndex.coerceIn(0, doc.numberOfPages - 1)
                    val page = doc.getPage(pageIndex)
                    val mediaBox = page.mediaBox

                    val sigWidth = mediaBox.width * placement.widthRatio
                    val sigHeight = mediaBox.height * placement.heightRatio
                    val xPos = mediaBox.width * placement.xRatio
                    // PDF coordinate origin is bottom-left; convert from UI top-left ratio
                    val yPos = mediaBox.height - (mediaBox.height * placement.yRatio) - sigHeight

                    val pdImage = LosslessFactory.createFromImage(doc, signatureBitmap)
                    PDPageContentStream(
                        doc,
                        page,
                        PDPageContentStream.AppendMode.APPEND,
                        true,
                        true
                    ).use { content ->
                        content.drawImage(pdImage, xPos, yPos, sigWidth, sigHeight)
                    }

                    context.contentResolver.openOutputStream(outputPdfUri)?.use { out ->
                        doc.save(out)
                    } ?: error("Cannot write signed PDF output stream")
                }
            } ?: error("Cannot open source PDF for signing")
        }
    }

    /**
     * Inspects a local PKCS#12 (.pfx / .p12) digital certificate using password without uploading anything.
     */
    suspend fun inspectPkcs12Certificate(
        certUri: Uri,
        password: String
    ): Result<Pkcs12CertificateInfo> = withContext(Dispatchers.IO) {
        runCatching {
            val keyStore = KeyStore.getInstance("PKCS12")
            context.contentResolver.openInputStream(certUri)?.use { stream ->
                keyStore.load(stream, password.toCharArray())
            } ?: error("Unable to read certificate file")

            val alias = keyStore.aliases().toList().firstOrNull { keyStore.isKeyEntry(it) }
                ?: error("No private signing key found in PKCS#12 container")
            val x509 = keyStore.getCertificate(alias) as? X509Certificate
                ?: error("Certificate is not X.509 compliant")

            val dateFormat = SimpleDateFormat("dd MMM yyyy", Locale.getDefault())
            Pkcs12CertificateInfo(
                alias = alias,
                subjectCn = extractCn(x509.subjectX500Principal.name),
                issuerCn = extractCn(x509.issuerX500Principal.name),
                serialNumberHex = x509.serialNumber.toString(16).uppercase(Locale.US),
                validUntilFormatted = dateFormat.format(x509.notAfter)
            )
        }
    }

    /**
     * Applies a real cryptographic PKCS#7 detached CMS digital signature + visual verification seal
     * onto the PDF using BouncyCastle and PdfBox saveIncremental.
     */
    suspend fun signPdfWithPkcs12(
        inputPdfUri: Uri,
        outputPdfUri: Uri,
        certUri: Uri,
        certPassword: String,
        signerReason: String,
        signerLocation: String,
        placement: SignaturePlacement
    ): Result<Pkcs12CertificateInfo> = withContext(Dispatchers.IO) {
        runCatching {
            val keyStore = KeyStore.getInstance("PKCS12")
            context.contentResolver.openInputStream(certUri)?.use { stream ->
                keyStore.load(stream, certPassword.toCharArray())
            } ?: error("Unable to open .pfx/.p12 certificate file")

            val alias = keyStore.aliases().toList().firstOrNull { keyStore.isKeyEntry(it) }
                ?: error("No private key entry inside PKCS#12 file")
            val privateKey = keyStore.getKey(alias, certPassword.toCharArray()) as PrivateKey
            val certChain: Array<Certificate> = keyStore.getCertificateChain(alias)
            val x509 = certChain.first() as X509Certificate
            val certInfo = Pkcs12CertificateInfo(
                alias = alias,
                subjectCn = extractCn(x509.subjectX500Principal.name),
                issuerCn = extractCn(x509.issuerX500Principal.name),
                serialNumberHex = x509.serialNumber.toString(16).uppercase(Locale.US),
                validUntilFormatted = SimpleDateFormat("dd MMM yyyy", Locale.getDefault()).format(x509.notAfter)
            )

            // Step 1: Stamp visual verification seal into a temp PDF so incremental signing covers it
            val stampedTempFile = File(context.cacheDir, "vajra_stamped_${System.currentTimeMillis()}.pdf")
            try {
                val stampBitmap = renderDigitalCertStampBitmap(certInfo, signerReason, signerLocation)
                context.contentResolver.openInputStream(inputPdfUri)?.use { input ->
                    PDDocument.load(input).use { doc ->
                        val page = doc.getPage(placement.pageIndex.coerceIn(0, doc.numberOfPages - 1))
                        val box = page.mediaBox
                        val sigW = box.width * placement.widthRatio
                        val sigH = box.height * placement.heightRatio
                        val xPos = box.width * placement.xRatio
                        val yPos = box.height - (box.height * placement.yRatio) - sigH
                        val pdImage = LosslessFactory.createFromImage(doc, stampBitmap)
                        PDPageContentStream(doc, page, PDPageContentStream.AppendMode.APPEND, true, true).use { cs ->
                            cs.drawImage(pdImage, xPos, yPos, sigW, sigH)
                        }
                        doc.save(stampedTempFile)
                    }
                }

                // Step 2: Load temp File & apply detached PKCS#7 cryptographic signature incrementally
                PDDocument.load(stampedTempFile).use { doc ->
                    val pdSignature = PDSignature().apply {
                        setFilter(PDSignature.FILTER_ADOBE_PPKLITE)
                        setSubFilter(PDSignature.SUBFILTER_ADBE_PKCS7_DETACHED)
                        name = certInfo.subjectCn
                        location = signerLocation
                        reason = signerReason
                        signDate = Calendar.getInstance()
                    }

                    val signatureInterface = SignatureInterface { content: InputStream ->
                        val bytes = content.readBytes()
                        val generator = CMSSignedDataGenerator()
                        val contentSigner = JcaContentSignerBuilder("SHA256withRSA").build(privateKey)
                        val signerInfoBuilder = JcaSignerInfoGeneratorBuilder(
                            JcaDigestCalculatorProviderBuilder().build()
                        ).build(contentSigner, x509)

                        generator.addSignerInfoGenerator(signerInfoBuilder)
                        generator.addCertificates(JcaCertStore(certChain.toList()))
                        generator.generate(CMSProcessableByteArray(bytes), false).encoded
                    }

                    doc.addSignature(pdSignature, signatureInterface)
                    context.contentResolver.openOutputStream(outputPdfUri)?.use { out ->
                        doc.saveIncremental(out)
                    } ?: error("Unable to open output stream for signed PDF")
                }
            } finally {
                stampedTempFile.delete()
            }

            certInfo
        }
    }

    fun renderDigitalCertStampBitmap(
        certInfo: Pkcs12CertificateInfo,
        reason: String,
        location: String
    ): Bitmap {
        val width = 760
        val height = 240
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#F0FDF4") }
        val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#0F766E")
            style = Paint.Style.STROKE
            strokeWidth = 5f
        }
        canvas.drawRoundRect(RectF(6f, 6f, width - 6f, height - 6f), 16f, 16f, bgPaint)
        canvas.drawRoundRect(RectF(6f, 6f, width - 6f, height - 6f), 16f, 16f, borderPaint)

        val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#0F4C5C")
            textSize = 32f
            typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
        }
        val bodyPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#1E293B")
            textSize = 24f
            typeface = Typeface.MONOSPACE
        }
        val timestamp = SimpleDateFormat("yyyy-MM-dd HH:mm:ss z", Locale.getDefault()).format(Date())

        canvas.drawText("DIGITALLY SIGNED (PKCS#12 / X.509)", 28f, 52f, titlePaint)
        canvas.drawText("Signer : ${certInfo.subjectCn}", 28f, 96f, bodyPaint)
        canvas.drawText("Issuer : ${certInfo.issuerCn}", 28f, 130f, bodyPaint)
        canvas.drawText("Reason : $reason | $location", 28f, 164f, bodyPaint)
        canvas.drawText("Date   : $timestamp", 28f, 198f, bodyPaint)

        return bitmap
    }

    private fun extractCn(dn: String): String {
        val match = Regex("CN=([^,]+)").find(dn)
        return match?.groupValues?.get(1)?.trim() ?: dn
    }
}
