package com.vajrapdf.studio.data.pdf

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.provider.OpenableColumns
import androidx.core.content.FileProvider
import com.tom_roush.pdfbox.io.MemoryUsageSetting
import com.tom_roush.pdfbox.multipdf.PDFMergerUtility
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.pdmodel.PDPage
import com.tom_roush.pdfbox.pdmodel.PDPageContentStream
import com.tom_roush.pdfbox.pdmodel.common.PDRectangle
import com.tom_roush.pdfbox.pdmodel.encryption.AccessPermission
import com.tom_roush.pdfbox.pdmodel.encryption.StandardProtectionPolicy
import com.tom_roush.pdfbox.pdmodel.font.PDType1Font
import com.tom_roush.pdfbox.pdmodel.graphics.image.JPEGFactory
import com.tom_roush.pdfbox.pdmodel.graphics.image.LosslessFactory
import com.tom_roush.pdfbox.pdmodel.graphics.image.PDImageXObject
import com.tom_roush.pdfbox.pdmodel.graphics.state.PDExtendedGraphicsState
import com.tom_roush.pdfbox.util.Matrix
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream

enum class CompressionLevel(val jpegQuality: Float, val label: String) {
    LOW(0.82f, "Low Compression (High Quality)"),
    MEDIUM(0.58f, "Medium Compression (Balanced)"),
    HIGH(0.35f, "High Compression (Smallest Size)")
}

data class PageTransformSpec(
    val sourcePageIndex: Int,
    val additionalRotationDegrees: Int = 0
)

data class CustomKbCompressionResult(
    val outputFile: File,
    val originalBytes: Long,
    val compressedBytes: Long
)

class PdfToolkitRepository(private val context: Context) {

    fun createStagingFile(prefix: String): File {
        val dir = File(context.cacheDir, "edited_staging").apply { mkdirs() }
        return File(dir, "${prefix}_${System.currentTimeMillis()}.pdf")
    }

    fun getFileProviderUri(file: File): Uri {
        return FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
    }

    suspend fun copyTempFileToSafUri(tempFile: File, outputUri: Uri): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            FileInputStream(tempFile).use { input ->
                context.contentResolver.openOutputStream(outputUri)?.use { out ->
                    input.copyTo(out)
                } ?: error("Cannot open destination stream")
                Unit
            }
        }
    }

    suspend fun persistRenamedCopyForSharing(tempFile: File, desiredName: String): Result<Pair<File, Uri>> =
        withContext(Dispatchers.IO) {
            runCatching {
                val safeName = sanitizePdfName(desiredName)
                val targetDir = File(context.filesDir, "signed").apply { mkdirs() }
                val destFile = File(targetDir, safeName)
                tempFile.copyTo(destFile, overwrite = true)
                destFile to getFileProviderUri(destFile)
            }
        }

    suspend fun querySizeBytes(uri: Uri): Long = withContext(Dispatchers.IO) {
        var size = 0L
        context.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
                val sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE)
                if (sizeIdx >= 0) size = cursor.getLong(sizeIdx)
            }
        }
        if (size <= 0L) {
            runCatching {
                context.contentResolver.openAssetFileDescriptor(uri, "r")?.use { afd ->
                    size = afd.length.coerceAtLeast(0L)
                }
            }
        }
        size
    }

    fun sanitizePdfName(rawName: String): String {
        val trimmed = rawName.trim().replace(Regex("[\\\\/:*?\"<>|]"), "_")
        val base = trimmed.ifEmpty { "VajraPDF_${System.currentTimeMillis()}" }
        return if (base.endsWith(".pdf", ignoreCase = true)) base else "$base.pdf"
    }

    /**
     * 1. Merge multiple PDFs in exact user order into a SAF URI or staging File.
     */
    suspend fun mergePdfs(inputUris: List<Uri>, outputUri: Uri): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val staged = mergePdfsToFile(inputUris).getOrThrow()
            try {
                copyTempFileToSafUri(staged, outputUri).getOrThrow()
            } finally {
                staged.delete()
            }
        }
    }

    suspend fun mergePdfsToFile(inputUris: List<Uri>): Result<File> = withContext(Dispatchers.IO) {
        runCatching {
            require(inputUris.size >= 2) { "Select at least two PDF files to merge." }
            val outFile = createStagingFile("merged")
            val merger = PDFMergerUtility()
            val openedStreams = mutableListOf<java.io.InputStream>()
            try {
                inputUris.forEach { uri ->
                    val stream = context.contentResolver.openInputStream(uri)
                        ?: error("Could not read input PDF: $uri")
                    openedStreams.add(stream)
                    merger.addSource(stream)
                }
                FileOutputStream(outFile).use { out ->
                    merger.destinationStream = out
                    merger.mergeDocuments(MemoryUsageSetting.setupTempFileOnly())
                }
            } finally {
                openedStreams.forEach { runCatching { it.close() } }
            }
            outFile
        }
    }

    /**
     * Parses range expressions like "1-5, 8, 10-12" into 0-based page indices.
     */
    fun parsePageRangeExpression(expression: String, totalPages: Int): List<Int> {
        val result = linkedSetOf<Int>()
        expression.split(",").map { it.trim() }.filter { it.isNotEmpty() }.forEach { token ->
            if (token.contains("-")) {
                val parts = token.split("-").mapNotNull { it.trim().toIntOrNull() }
                if (parts.size == 2) {
                    val start = parts[0].coerceIn(1, totalPages)
                    val end = parts[1].coerceIn(1, totalPages)
                    val range = if (start <= end) start..end else end..start
                    range.forEach { result.add(it - 1) }
                }
            } else {
                token.toIntOrNull()?.takeIf { it in 1..totalPages }?.let { result.add(it - 1) }
            }
        }
        return result.toList()
    }

    /**
     * 2. Split / Extract selected pages into a SAF URI or staging File.
     */
    suspend fun splitAndExtractPages(
        inputUri: Uri,
        zeroBasedPages: List<Int>,
        outputUri: Uri
    ): Result<Int> = withContext(Dispatchers.IO) {
        runCatching {
            val (staged, count) = splitAndExtractPagesToFile(inputUri, zeroBasedPages).getOrThrow()
            try {
                copyTempFileToSafUri(staged, outputUri).getOrThrow()
            } finally {
                staged.delete()
            }
            count
        }
    }

    suspend fun splitAndExtractPagesToFile(
        inputUri: Uri,
        zeroBasedPages: List<Int>
    ): Result<Pair<File, Int>> = withContext(Dispatchers.IO) {
        runCatching {
            require(zeroBasedPages.isNotEmpty()) { "Select at least one valid page to extract." }
            val outFile = createStagingFile("split")
            context.contentResolver.openInputStream(inputUri)?.use { input ->
                PDDocument.load(input).use { sourceDoc ->
                    PDDocument().use { targetDoc ->
                        zeroBasedPages
                            .filter { it in 0 until sourceDoc.numberOfPages }
                            .forEach { idx -> targetDoc.importPage(sourceDoc.getPage(idx)) }
                        targetDoc.save(outFile)
                        outFile to targetDoc.numberOfPages
                    }
                }
            } ?: error("Cannot read source PDF")
        }
    }

    /**
     * 3A. Convert gallery/camera images into a multi-page A4 PDF.
     */
    suspend fun imagesToPdf(imageUris: List<Uri>, outputUri: Uri): Result<Int> = withContext(Dispatchers.IO) {
        runCatching {
            require(imageUris.isNotEmpty()) { "Select at least one image." }
            PDDocument().use { doc ->
                imageUris.forEach { imgUri ->
                    val bitmap = context.contentResolver.openInputStream(imgUri)?.use {
                        BitmapFactory.decodeStream(it)
                    } ?: return@forEach

                    val pageRect = PDRectangle.A4
                    val page = PDPage(pageRect)
                    doc.addPage(page)

                    val pdImage = LosslessFactory.createFromImage(doc, bitmap)
                    val margin = 24f
                    val availW = pageRect.width - margin * 2
                    val availH = pageRect.height - margin * 2
                    val scale = minOf(availW / bitmap.width.toFloat(), availH / bitmap.height.toFloat())
                    val drawW = bitmap.width * scale
                    val drawH = bitmap.height * scale
                    val x = (pageRect.width - drawW) / 2f
                    val y = (pageRect.height - drawH) / 2f

                    PDPageContentStream(doc, page).use { cs ->
                        cs.drawImage(pdImage, x, y, drawW, drawH)
                    }
                    bitmap.recycle()
                }
                context.contentResolver.openOutputStream(outputUri)?.use { out ->
                    doc.save(out)
                } ?: error("Unable to write generated PDF")
                doc.numberOfPages
            }
        }
    }

    /**
     * 3B. Export PDF pages as high-resolution PNG images into app private exports folder.
     */
    suspend fun exportPdfToPngImages(inputUri: Uri, targetWidthPx: Int = 1600): Result<List<File>> =
        withContext(Dispatchers.IO) {
            runCatching {
                val exportDir = File(context.filesDir, "exports/pdf_${System.currentTimeMillis()}").apply { mkdirs() }
                val exportedFiles = mutableListOf<File>()
                val pfd = context.contentResolver.openFileDescriptor(inputUri, "r")
                    ?: error("Unable to open PDF for image export")
                pfd.use { descriptor ->
                    PdfRenderer(descriptor).use { renderer ->
                        for (i in 0 until renderer.pageCount) {
                            renderer.openPage(i).use { page ->
                                val aspect = page.height.toFloat() / page.width.toFloat().coerceAtLeast(1f)
                                val bmp = Bitmap.createBitmap(
                                    targetWidthPx,
                                    (targetWidthPx * aspect).toInt().coerceAtLeast(100),
                                    Bitmap.Config.ARGB_8888
                                )
                                android.graphics.Canvas(bmp).drawColor(android.graphics.Color.WHITE)
                                page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_PRINT)
                                val outFile = File(exportDir, "page_${i + 1}.png")
                                FileOutputStream(outFile).use { fos ->
                                    bmp.compress(Bitmap.CompressFormat.PNG, 100, fos)
                                }
                                bmp.recycle()
                                exportedFiles.add(outFile)
                            }
                        }
                    }
                }
                exportedFiles
            }
        }

    /**
     * 4. Rotate (90/180/270) and reorder pages into a SAF URI or staging File.
     */
    suspend fun rotateAndReorderPages(
        inputUri: Uri,
        specs: List<PageTransformSpec>,
        outputUri: Uri
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val staged = rotateAndReorderPagesToFile(inputUri, specs).getOrThrow()
            try {
                copyTempFileToSafUri(staged, outputUri).getOrThrow()
            } finally {
                staged.delete()
            }
        }
    }

    suspend fun rotateAndReorderPagesToFile(
        inputUri: Uri,
        specs: List<PageTransformSpec>
    ): Result<File> = withContext(Dispatchers.IO) {
        runCatching {
            val outFile = createStagingFile("rotated")
            context.contentResolver.openInputStream(inputUri)?.use { input ->
                PDDocument.load(input).use { source ->
                    PDDocument().use { target ->
                        specs.forEach { spec ->
                            if (spec.sourcePageIndex in 0 until source.numberOfPages) {
                                val imported = target.importPage(source.getPage(spec.sourcePageIndex))
                                imported.rotation = (imported.rotation + spec.additionalRotationDegrees) % 360
                            }
                        }
                        target.save(outFile)
                    }
                }
            } ?: error("Unable to open source PDF")
            outFile
        }
    }

    /**
     * 5A. Standard Preset Compression (Low / Medium / High).
     */
    suspend fun compressPdf(
        inputUri: Uri,
        level: CompressionLevel,
        outputUri: Uri
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val outFile = compressPassToFile(inputUri, level.jpegQuality, scaleFactor = 1.0f)
            try {
                copyTempFileToSafUri(outFile, outputUri).getOrThrow()
            } finally {
                outFile.delete()
            }
        }
    }

    /**
     * 5B. Custom Target KB Compression (e.g., 100 KB, 200 KB, 500 KB) with iterative quality + downscaling.
     */
    suspend fun compressPdfToTargetKb(
        inputUri: Uri,
        targetKb: Int
    ): Result<CustomKbCompressionResult> = withContext(Dispatchers.IO) {
        runCatching {
            val safeTargetBytes = (targetKb.coerceIn(25, 50_000)) * 1024L
            val originalBytes = querySizeBytes(inputUri)

            // Progressive compression steps: (jpegQuality, bitmapScaleFactor)
            val passes = listOf(
                0.78f to 1.0f,
                0.60f to 0.90f,
                0.45f to 0.75f,
                0.32f to 0.60f,
                0.22f to 0.48f,
                0.15f to 0.35f
            )

            var bestFile: File? = null
            var bestSize = Long.MAX_VALUE

            for ((quality, scale) in passes) {
                val candidate = compressPassToFile(inputUri, quality, scale)
                val candidateSize = candidate.length()
                if (candidateSize < bestSize) {
                    bestFile?.delete()
                    bestFile = candidate
                    bestSize = candidateSize
                } else {
                    candidate.delete()
                }
                if (candidateSize <= safeTargetBytes) {
                    break
                }
            }

            val finalFile = bestFile ?: error("Compression produced no output file")
            CustomKbCompressionResult(
                outputFile = finalFile,
                originalBytes = if (originalBytes > 0L) originalBytes else finalFile.length(),
                compressedBytes = finalFile.length()
            )
        }
    }

    private fun compressPassToFile(inputUri: Uri, jpegQuality: Float, scaleFactor: Float): File {
        val outFile = createStagingFile("compressed")
        context.contentResolver.openInputStream(inputUri)?.use { input ->
            PDDocument.load(input).use { doc ->
                for (page in doc.pages) {
                    val resources = page.resources ?: continue
                    for (name in resources.xObjectNames) {
                        val xObj = runCatching { resources.getXObject(name) }.getOrNull()
                        if (xObj is PDImageXObject) {
                            val rawBitmap = runCatching { xObj.image }.getOrNull() ?: continue
                            val scaledBitmap = if (scaleFactor < 0.99f && rawBitmap.width > 240 && rawBitmap.height > 240) {
                                Bitmap.createScaledBitmap(
                                    rawBitmap,
                                    (rawBitmap.width * scaleFactor).toInt().coerceAtLeast(120),
                                    (rawBitmap.height * scaleFactor).toInt().coerceAtLeast(120),
                                    true
                                )
                            } else {
                                rawBitmap
                            }
                            val compressed = JPEGFactory.createFromImage(doc, scaledBitmap, jpegQuality)
                            resources.put(name, compressed)
                            if (scaledBitmap !== rawBitmap) scaledBitmap.recycle()
                            rawBitmap.recycle()
                        }
                    }
                }
                doc.save(outFile)
            }
        } ?: error("Unable to read PDF for compression")
        return outFile
    }

    /**
     * 6A. Add AES-256 password encryption to a PDF.
     */
    suspend fun protectPdfWithPassword(
        inputUri: Uri,
        userPassword: String,
        ownerPassword: String,
        outputUri: Uri
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            require(userPassword.isNotBlank()) { "Password cannot be blank." }
            context.contentResolver.openInputStream(inputUri)?.use { input ->
                PDDocument.load(input).use { doc ->
                    val permissions = AccessPermission().apply {
                        setCanPrint(true)
                        setCanModify(false)
                    }
                    val policy = StandardProtectionPolicy(
                        ownerPassword.ifBlank { userPassword },
                        userPassword,
                        permissions
                    ).apply {
                        encryptionKeyLength = 256
                    }
                    doc.protect(policy)
                    context.contentResolver.openOutputStream(outputUri)?.use { out ->
                        doc.save(out)
                    } ?: error("Unable to save encrypted PDF")
                }
            } ?: error("Unable to open source PDF")
        }
    }

    /**
     * 6B. Remove password protection from an encrypted PDF once unlocked with valid password.
     */
    suspend fun unlockPdf(
        inputUri: Uri,
        password: String,
        outputUri: Uri
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            context.contentResolver.openInputStream(inputUri)?.use { input ->
                PDDocument.load(input, password).use { doc ->
                    doc.isAllSecurityToBeRemoved = true
                    context.contentResolver.openOutputStream(outputUri)?.use { out ->
                        doc.save(out)
                    } ?: error("Unable to write unlocked PDF")
                }
            } ?: error("Unable to open locked PDF")
        }
    }

    /**
     * 7. Add diagonal text watermark and/or bottom-center page numbering.
     */
    suspend fun addWatermarkAndPageNumbers(
        inputUri: Uri,
        watermarkText: String,
        watermarkOpacity: Float,
        addPageNumbers: Boolean,
        outputUri: Uri
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val staged = addWatermarkAndPageNumbersToFile(
                inputUri, watermarkText, watermarkOpacity, addPageNumbers
            ).getOrThrow()
            try {
                copyTempFileToSafUri(staged, outputUri).getOrThrow()
            } finally {
                staged.delete()
            }
        }
    }

    suspend fun addWatermarkAndPageNumbersToFile(
        inputUri: Uri,
        watermarkText: String,
        watermarkOpacity: Float,
        addPageNumbers: Boolean
    ): Result<File> = withContext(Dispatchers.IO) {
        runCatching {
            val outFile = createStagingFile("watermarked")
            context.contentResolver.openInputStream(inputUri)?.use { input ->
                PDDocument.load(input).use { doc ->
                    val total = doc.numberOfPages
                    doc.pages.forEachIndexed { idx, page ->
                        val box = page.mediaBox
                        PDPageContentStream(doc, page, PDPageContentStream.AppendMode.APPEND, true, true).use { cs ->
                            if (watermarkText.isNotBlank()) {
                                val gs = PDExtendedGraphicsState().apply {
                                    nonStrokingAlphaConstant = watermarkOpacity.coerceIn(0.08f, 0.7f)
                                }
                                cs.saveGraphicsState()
                                cs.setGraphicsStateParameters(gs)
                                cs.setNonStrokingColor(160, 32, 32)
                                cs.beginText()
                                cs.setFont(PDType1Font.HELVETICA_BOLD, 46f)
                                val centerX = box.width / 2f - (watermarkText.length * 10f)
                                val centerY = box.height / 2f
                                cs.setTextMatrix(Matrix.getRotateInstance(Math.toRadians(40.0), centerX, centerY))
                                cs.showText(watermarkText)
                                cs.endText()
                                cs.restoreGraphicsState()
                            }

                            if (addPageNumbers) {
                                val label = "Page ${idx + 1} of $total"
                                cs.saveGraphicsState()
                                cs.setNonStrokingColor(71, 85, 105)
                                cs.beginText()
                                cs.setFont(PDType1Font.HELVETICA, 10f)
                                cs.newLineAtOffset(box.width / 2f - 28f, 22f)
                                cs.showText(label)
                                cs.endText()
                                cs.restoreGraphicsState()
                            }
                        }
                    }
                    doc.save(outFile)
                }
            } ?: error("Unable to open PDF")
            outFile
        }
    }
}
