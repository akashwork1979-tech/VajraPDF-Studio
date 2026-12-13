package com.vajrapdf.studio.viewmodel

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.provider.OpenableColumns
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.vajrapdf.studio.VajraPdfApplication
import com.vajrapdf.studio.data.local.BookmarkEntity
import com.vajrapdf.studio.data.local.FitMode
import com.vajrapdf.studio.data.local.ReaderPreferences
import com.vajrapdf.studio.data.local.ReadingColorMode
import com.vajrapdf.studio.data.local.RecentPdfEntity
import com.vajrapdf.studio.data.local.SavedSignatureEntity
import com.vajrapdf.studio.data.local.ScrollAxis
import com.vajrapdf.studio.data.pdf.CompressionLevel
import com.vajrapdf.studio.data.pdf.OutlineEntry
import com.vajrapdf.studio.data.pdf.PageTransformSpec
import com.vajrapdf.studio.data.pdf.PdfRenderEngine
import com.vajrapdf.studio.data.pdf.PdfTtsManager
import com.vajrapdf.studio.data.pdf.Pkcs12CertificateInfo
import com.vajrapdf.studio.data.pdf.SearchMatch
import com.vajrapdf.studio.data.pdf.SignaturePlacement
import com.vajrapdf.studio.data.pdf.TtsUiState
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream

data class ActivePdfState(
    val uri: Uri? = null,
    val displayName: String = "",
    val fileSizeBytes: Long = 0L,
    val pageCount: Int = 0,
    val currentPage: Int = 0,
    val isLoading: Boolean = false,
    val extractedPagesText: List<String> = emptyList(),
    val outline: List<OutlineEntry> = emptyList(),
    val searchQuery: String = "",
    val searchMatches: List<SearchMatch> = emptyList(),
    val activeMatchIndex: Int = 0,
    val pendingSignatureBitmap: Bitmap? = null,
    val pendingSignatureLabel: String = ""
)

data class PendingEditedPdf(
    val tempFile: File,
    val suggestedName: String,
    val editSummary: String,
    val originalBytes: Long? = null,
    val resultBytes: Long? = null
)

class MainViewModel(private val app: VajraPdfApplication) : ViewModel() {

    private val renderEngine = PdfRenderEngine(app)
    private val ttsManager = PdfTtsManager(app)
    private val windowsTransferClient = com.vajrapdf.studio.data.pdf.WindowsDscTransferClient(app)

    val recentPdfs: StateFlow<List<RecentPdfEntity>> = app.database.recentPdfDao()
        .observeRecents()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val allBookmarks: StateFlow<List<BookmarkEntity>> = app.database.bookmarkDao()
        .observeAllBookmarks()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val savedSignatures: StateFlow<List<SavedSignatureEntity>> = app.database.savedSignatureDao()
        .observeSignatures()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val preferences: StateFlow<ReaderPreferences> = app.preferencesRepository.preferencesFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), ReaderPreferences())

    val ttsState: StateFlow<TtsUiState> = ttsManager.state

    private val _activePdf = MutableStateFlow(ActivePdfState())
    val activePdf: StateFlow<ActivePdfState> = _activePdf.asStateFlow()

    private val _isFullScreen = MutableStateFlow(false)
    val isFullScreen: StateFlow<Boolean> = _isFullScreen.asStateFlow()

    private val _pendingEditedPdf = MutableStateFlow<PendingEditedPdf?>(null)
    val pendingEditedPdf: StateFlow<PendingEditedPdf?> = _pendingEditedPdf.asStateFlow()

    private val _statusBanner = MutableStateFlow<String?>(null)
    val statusBanner: StateFlow<String?> = _statusBanner.asStateFlow()

    private val _isBusy = MutableStateFlow(false)
    val isBusy: StateFlow<Boolean> = _isBusy.asStateFlow()

    private val _loadedCertInfo = MutableStateFlow<Pkcs12CertificateInfo?>(null)
    val loadedCertInfo: StateFlow<Pkcs12CertificateInfo?> = _loadedCertInfo.asStateFlow()

    fun setFullScreen(enabled: Boolean) {
        _isFullScreen.value = enabled
    }

    fun clearStatusBanner() {
        _statusBanner.value = null
    }

    fun dismissPendingEdit() {
        _pendingEditedPdf.value?.tempFile?.delete()
        _pendingEditedPdf.value = null
    }

    fun openDocument(uri: Uri) {
        viewModelScope.launch {
            runCatching {
                app.contentResolver.takePersistableUriPermission(
                    uri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION
                )
            }
            _activePdf.value = _activePdf.value.copy(isLoading = true)
            val openResult = renderEngine.openUri(uri)
            openResult.onSuccess { count ->
                val (name, size) = queryDisplayNameAndSize(app, uri)
                _activePdf.value = ActivePdfState(
                    uri = uri,
                    displayName = name,
                    fileSizeBytes = size,
                    pageCount = count,
                    currentPage = 0,
                    isLoading = false
                )
                app.database.recentPdfDao().upsert(
                    RecentPdfEntity(
                        uriString = uri.toString(),
                        displayName = name,
                        pageCount = count,
                        fileSizeBytes = size,
                        lastOpenedEpochMs = System.currentTimeMillis()
                    )
                )
                launch {
                    val pagesText = runCatching { app.textSearchEngine.extractAllPagesText(uri) }.getOrDefault(emptyList())
                    val outline = runCatching { app.textSearchEngine.extractOutline(uri) }.getOrDefault(emptyList())
                    _activePdf.value = _activePdf.value.copy(
                        extractedPagesText = pagesText,
                        outline = outline
                    )
                }
            }.onFailure { err ->
                _activePdf.value = _activePdf.value.copy(isLoading = false)
                _statusBanner.value = "Could not open PDF: ${err.localizedMessage}"
            }
        }
    }

    fun importSignedPdfFromWindowsLan(localLanUrl: String, onImported: () -> Unit) {
        runToolkitTask("Importing Windows DSC signed PDF over local Wi-Fi...") {
            windowsTransferClient.downloadSignedPdfFromLocalWindowsPc(localLanUrl).onSuccess { res ->
                _statusBanner.value = "Imported ${res.savedFile.name} (${res.fileSizeBytes / 1024} KB) from Windows PC."
                openDocument(res.shareUri)
                onImported()
            }
        }
    }

    suspend fun renderPage(pageIndex: Int, widthPx: Int, isThumbnail: Boolean = false): Bitmap? {
        return renderEngine.renderPage(pageIndex, widthPx, isThumbnail)
    }

    fun setCurrentPage(pageIndex: Int) {
        val current = _activePdf.value
        val clamped = pageIndex.coerceIn(0, (current.pageCount - 1).coerceAtLeast(0))
        _activePdf.value = current.copy(currentPage = clamped)
        current.uri?.let { uri ->
            viewModelScope.launch {
                app.database.recentPdfDao().updateLastPage(uri.toString(), clamped, System.currentTimeMillis())
            }
        }
    }

    fun toggleBookmarkForCurrentPage() {
        val doc = _activePdf.value
        val uriStr = doc.uri?.toString() ?: return
        val pageIdx = doc.currentPage
        viewModelScope.launch {
            val existing = allBookmarks.value.firstOrNull { it.documentUri == uriStr && it.pageIndex == pageIdx }
            if (existing != null) {
                app.database.bookmarkDao().deleteById(existing.id)
                _statusBanner.value = "Removed bookmark on Page ${pageIdx + 1}"
            } else {
                app.database.bookmarkDao().insert(
                    BookmarkEntity(
                        documentUri = uriStr,
                        documentName = doc.displayName,
                        pageIndex = pageIdx,
                        label = "Page ${pageIdx + 1}",
                        createdEpochMs = System.currentTimeMillis()
                    )
                )
                _statusBanner.value = "Bookmarked Page ${pageIdx + 1}"
            }
        }
    }

    fun searchInDocument(query: String) {
        val state = _activePdf.value
        val matches = app.textSearchEngine.searchInExtractedPages(state.extractedPagesText, query)
        _activePdf.value = state.copy(
            searchQuery = query,
            searchMatches = matches,
            activeMatchIndex = 0,
            currentPage = matches.firstOrNull()?.pageIndex ?: state.currentPage
        )
    }

    fun navigateSearchMatch(delta: Int) {
        val state = _activePdf.value
        if (state.searchMatches.isEmpty()) return
        val next = (state.activeMatchIndex + delta + state.searchMatches.size) % state.searchMatches.size
        val match = state.searchMatches[next]
        _activePdf.value = state.copy(activeMatchIndex = next, currentPage = match.pageIndex)
    }

    fun startTtsForCurrentPage() {
        val state = _activePdf.value
        val text = state.extractedPagesText.getOrNull(state.currentPage).orEmpty()
        if (text.isBlank()) {
            _statusBanner.value = "No selectable text found on Page ${state.currentPage + 1} for Audio Reader."
            return
        }
        ttsManager.setLanguage(preferences.value.ttsLanguageTag)
        ttsManager.setSpeechRate(preferences.value.ttsSpeed)
        ttsManager.speakText(text)
    }

    fun pauseOrResumeTts() {
        val current = ttsState.value
        when {
            current.isSpeaking -> ttsManager.pause()
            current.isPaused -> ttsManager.resume()
            else -> startTtsForCurrentPage()
        }
    }

    fun stopTts() = ttsManager.stop()

    fun setTtsLanguage(tag: String) {
        ttsManager.setLanguage(tag)
        viewModelScope.launch { app.preferencesRepository.setTtsLanguage(tag) }
    }

    fun setTtsSpeed(speed: Float) {
        ttsManager.setSpeechRate(speed)
        viewModelScope.launch { app.preferencesRepository.setTtsSpeed(speed) }
    }

    fun setColorMode(mode: ReadingColorMode) = viewModelScope.launch { app.preferencesRepository.setColorMode(mode) }
    fun setScrollAxis(axis: ScrollAxis) = viewModelScope.launch { app.preferencesRepository.setScrollAxis(axis) }
    fun setFitMode(mode: FitMode) = viewModelScope.launch { app.preferencesRepository.setFitMode(mode) }
    fun setAppDarkTheme(dark: Boolean) = viewModelScope.launch { app.preferencesRepository.setDarkTheme(dark) }

    fun saveSignatureToVault(title: String, type: String, bitmap: Bitmap) {
        viewModelScope.launch {
            val filePath = withContext(Dispatchers.IO) {
                val dir = File(app.filesDir, "signatures").apply { mkdirs() }
                val file = File(dir, "sig_${System.currentTimeMillis()}.png")
                FileOutputStream(file).use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
                file.absolutePath
            }
            app.database.savedSignatureDao().insert(
                SavedSignatureEntity(
                    title = title,
                    type = type,
                    imageFilePath = filePath,
                    createdEpochMs = System.currentTimeMillis()
                )
            )
            _activePdf.value = _activePdf.value.copy(
                pendingSignatureBitmap = bitmap,
                pendingSignatureLabel = title
            )
            _statusBanner.value = "Saved '$title' to local Signature Vault. Open any PDF to place it."
        }
    }

    fun setPendingSignature(bitmap: Bitmap?, label: String) {
        _activePdf.value = _activePdf.value.copy(pendingSignatureBitmap = bitmap, pendingSignatureLabel = label)
    }

    /**
     * Stages visual signature into a temp file and opens instant Rename & Save dialog.
     */
    fun stageVisualSignatureForRename(placement: SignaturePlacement) {
        val sourceUri = _activePdf.value.uri ?: return
        val sigBmp = _activePdf.value.pendingSignatureBitmap ?: return
        val baseName = _activePdf.value.displayName.removeSuffix(".pdf")
        runToolkitTask("Embedding signature onto PDF...") {
            val stagedFile = app.toolkitRepository.createStagingFile("signed")
            val stagedUri = app.toolkitRepository.getFileProviderUri(stagedFile)
            app.signatureEngine.applyVisualSignature(sourceUri, stagedUri, sigBmp, placement)
                .onSuccess {
                    _activePdf.value = _activePdf.value.copy(pendingSignatureBitmap = null, pendingSignatureLabel = "")
                    _pendingEditedPdf.value = PendingEditedPdf(
                        tempFile = stagedFile,
                        suggestedName = "Signed_$baseName.pdf",
                        editSummary = "Signature embedded on Page ${placement.pageIndex + 1}",
                        resultBytes = stagedFile.length()
                    )
                }
        }
    }

    fun commitVisualSignatureToOutput(outputUri: Uri, placement: SignaturePlacement) {
        val sourceUri = _activePdf.value.uri ?: return
        val sigBmp = _activePdf.value.pendingSignatureBitmap ?: return
        runToolkitTask("Embedding signature onto PDF...") {
            app.signatureEngine.applyVisualSignature(sourceUri, outputUri, sigBmp, placement)
                .onSuccess {
                    _activePdf.value = _activePdf.value.copy(pendingSignatureBitmap = null, pendingSignatureLabel = "")
                    _statusBanner.value = "Signed PDF saved locally."
                    openDocument(outputUri)
                }
        }
    }

    /**
     * In-Viewer & Multi-Select Operations that immediately open the Rename & Save dialog.
     */
    fun stageCustomKbCompression(targetKb: Int) {
        val src = _activePdf.value.uri ?: return
        val baseName = _activePdf.value.displayName.removeSuffix(".pdf")
        runToolkitTask("Compressing PDF toward ${targetKb} KB...") {
            app.toolkitRepository.compressPdfToTargetKb(src, targetKb).onSuccess { res ->
                _pendingEditedPdf.value = PendingEditedPdf(
                    tempFile = res.outputFile,
                    suggestedName = "${baseName}_${targetKb}KB.pdf",
                    editSummary = "Compressed to target ~${targetKb} KB",
                    originalBytes = res.originalBytes,
                    resultBytes = res.compressedBytes
                )
            }
        }
    }

    fun stageInViewerSplit(rangeExpression: String) {
        val doc = _activePdf.value
        val src = doc.uri ?: return
        val pages = app.toolkitRepository.parsePageRangeExpression(rangeExpression, doc.pageCount)
        val baseName = doc.displayName.removeSuffix(".pdf")
        runToolkitTask("Extracting ${pages.size} pages...") {
            app.toolkitRepository.splitAndExtractPagesToFile(src, pages).onSuccess { (file, count) ->
                _pendingEditedPdf.value = PendingEditedPdf(
                    tempFile = file,
                    suggestedName = "${baseName}_pages.pdf",
                    editSummary = "Extracted $count page(s) ($rangeExpression)",
                    resultBytes = file.length()
                )
            }
        }
    }

    fun stageMergePdfsForRename(uris: List<Uri>, suggestedBase: String = "Merged_Document") {
        runToolkitTask("Merging ${uris.size} PDFs offline...") {
            app.toolkitRepository.mergePdfsToFile(uris).onSuccess { file ->
                _pendingEditedPdf.value = PendingEditedPdf(
                    tempFile = file,
                    suggestedName = "${suggestedBase}.pdf",
                    editSummary = "Merged ${uris.size} PDF files",
                    resultBytes = file.length()
                )
            }
        }
    }

    fun stageRotateCurrentPageForRename(degrees: Int = 90) {
        val doc = _activePdf.value
        val src = doc.uri ?: return
        val baseName = doc.displayName.removeSuffix(".pdf")
        val specs = (0 until doc.pageCount).map { idx ->
            PageTransformSpec(idx, if (idx == doc.currentPage) degrees else 0)
        }
        runToolkitTask("Rotating Page ${doc.currentPage + 1} by $degrees°...") {
            app.toolkitRepository.rotateAndReorderPagesToFile(src, specs).onSuccess { file ->
                _pendingEditedPdf.value = PendingEditedPdf(
                    tempFile = file,
                    suggestedName = "${baseName}_rotated.pdf",
                    editSummary = "Rotated Page ${doc.currentPage + 1} by $degrees°",
                    resultBytes = file.length()
                )
            }
        }
    }

    fun stageWatermarkForRename(watermarkText: String, addPageNumbers: Boolean) {
        val doc = _activePdf.value
        val src = doc.uri ?: return
        val baseName = doc.displayName.removeSuffix(".pdf")
        runToolkitTask("Applying watermark & page numbers...") {
            app.toolkitRepository.addWatermarkAndPageNumbersToFile(
                src, watermarkText, 0.25f, addPageNumbers
            ).onSuccess { file ->
                _pendingEditedPdf.value = PendingEditedPdf(
                    tempFile = file,
                    suggestedName = "${baseName}_stamped.pdf",
                    editSummary = "Stamped watermark & page numbering",
                    resultBytes = file.length()
                )
            }
        }
    }

    /**
     * Commits pending edited PDF to a user-chosen SAF destination URI.
     */
    fun savePendingEditToSaf(outputUri: Uri, finalName: String) {
        val pending = _pendingEditedPdf.value ?: return
        viewModelScope.launch {
            _isBusy.value = true
            app.toolkitRepository.copyTempFileToSafUri(pending.tempFile, outputUri)
                .onSuccess {
                    pending.tempFile.delete()
                    _pendingEditedPdf.value = null
                    _statusBanner.value = "Saved $finalName locally."
                    openDocument(outputUri)
                }
                .onFailure { err ->
                    _statusBanner.value = "Save failed: ${err.localizedMessage}"
                }
            _isBusy.value = false
        }
    }

    /**
     * Saves pending edited PDF with custom filename in private signed/ folder and returns a FileProvider URI for instant sharing.
     */
    fun savePendingEditLocallyAndShare(finalName: String, onReadyToShare: (Uri, String) -> Unit) {
        val pending = _pendingEditedPdf.value ?: return
        viewModelScope.launch {
            _isBusy.value = true
            app.toolkitRepository.persistRenamedCopyForSharing(pending.tempFile, finalName)
                .onSuccess { (savedFile, shareUri) ->
                    pending.tempFile.delete()
                    _pendingEditedPdf.value = null
                    openDocument(shareUri)
                    _statusBanner.value = "Saved ${savedFile.name} & opening Share..."
                    onReadyToShare(shareUri, savedFile.name)
                }
                .onFailure { err ->
                    _statusBanner.value = "Could not save/share: ${err.localizedMessage}"
                }
            _isBusy.value = false
        }
    }

    fun inspectPkcs12(certUri: Uri, password: String) {
        viewModelScope.launch {
            _isBusy.value = true
            app.signatureEngine.inspectPkcs12Certificate(certUri, password)
                .onSuccess { info ->
                    _loadedCertInfo.value = info
                    _statusBanner.value = "Certificate verified: ${info.subjectCn}"
                }
                .onFailure { err ->
                    _loadedCertInfo.value = null
                    _statusBanner.value = "Certificate error: ${err.localizedMessage}"
                }
            _isBusy.value = false
        }
    }

    fun signWithPkcs12(
        inputPdfUri: Uri,
        outputPdfUri: Uri,
        certUri: Uri,
        password: String,
        reason: String,
        location: String,
        placement: SignaturePlacement
    ) {
        runToolkitTask("Applying PKCS#12 cryptographic signature...") {
            app.signatureEngine.signPdfWithPkcs12(
                inputPdfUri, outputPdfUri, certUri, password, reason, location, placement
            ).onSuccess { info ->
                _statusBanner.value = "Cryptographically signed by ${info.subjectCn}"
                openDocument(outputPdfUri)
            }
        }
    }

    fun runMergePdfs(uris: List<Uri>, outputUri: Uri) {
        runToolkitTask("Merging ${uris.size} PDFs offline...") {
            app.toolkitRepository.mergePdfs(uris, outputUri).onSuccess {
                _statusBanner.value = "Merged ${uris.size} PDFs successfully."
                openDocument(outputUri)
            }
        }
    }

    fun runSplitPdf(inputUri: Uri, rangeExpression: String, totalPages: Int, outputUri: Uri) {
        val pages = app.toolkitRepository.parsePageRangeExpression(rangeExpression, totalPages)
        runToolkitTask("Extracting ${pages.size} pages...") {
            app.toolkitRepository.splitAndExtractPages(inputUri, pages, outputUri).onSuccess { extracted ->
                _statusBanner.value = "Extracted $extracted pages into new PDF."
                openDocument(outputUri)
            }
        }
    }

    fun runImagesToPdf(imageUris: List<Uri>, outputUri: Uri) {
        runToolkitTask("Compiling ${imageUris.size} images to PDF...") {
            app.toolkitRepository.imagesToPdf(imageUris, outputUri).onSuccess { pages ->
                _statusBanner.value = "Created $pages-page PDF from images."
                openDocument(outputUri)
            }
        }
    }

    fun runPdfToImages(inputUri: Uri) {
        runToolkitTask("Rendering PDF pages to high-res PNG...") {
            app.toolkitRepository.exportPdfToPngImages(inputUri).onSuccess { files ->
                _statusBanner.value = "Exported ${files.size} PNG pages to local storage."
            }
        }
    }

    fun runRotateAndReorder(inputUri: Uri, specs: List<PageTransformSpec>, outputUri: Uri) {
        runToolkitTask("Applying page rotation and ordering...") {
            app.toolkitRepository.rotateAndReorderPages(inputUri, specs, outputUri).onSuccess {
                _statusBanner.value = "Saved rotated/reordered PDF."
                openDocument(outputUri)
            }
        }
    }

    fun runCompressPdf(inputUri: Uri, level: CompressionLevel, outputUri: Uri) {
        runToolkitTask("Optimizing embedded images (${level.label})...") {
            app.toolkitRepository.compressPdf(inputUri, level, outputUri).onSuccess {
                _statusBanner.value = "Compressed PDF saved locally."
                openDocument(outputUri)
            }
        }
    }

    fun runProtectPdf(inputUri: Uri, userPass: String, ownerPass: String, outputUri: Uri) {
        runToolkitTask("Encrypting PDF with AES-256...") {
            app.toolkitRepository.protectPdfWithPassword(inputUri, userPass, ownerPass, outputUri).onSuccess {
                _statusBanner.value = "PDF encrypted with AES-256 password protection."
            }
        }
    }

    fun runUnlockPdf(inputUri: Uri, password: String, outputUri: Uri) {
        runToolkitTask("Removing PDF password encryption...") {
            app.toolkitRepository.unlockPdf(inputUri, password, outputUri).onSuccess {
                _statusBanner.value = "Unlocked PDF saved locally."
                openDocument(outputUri)
            }
        }
    }

    fun runWatermarkAndPageNumbers(
        inputUri: Uri,
        watermarkText: String,
        opacity: Float,
        addPageNumbers: Boolean,
        outputUri: Uri
    ) {
        runToolkitTask("Stamping watermark and page numbers...") {
            app.toolkitRepository.addWatermarkAndPageNumbers(
                inputUri, watermarkText, opacity, addPageNumbers, outputUri
            ).onSuccess {
                _statusBanner.value = "Watermark & page numbers applied."
                openDocument(outputUri)
            }
        }
    }

    private fun <T> runToolkitTask(progressMsg: String, block: suspend () -> Result<T>) {
        viewModelScope.launch {
            _isBusy.value = true
            _statusBanner.value = progressMsg
            val result = block()
            result.onFailure { err ->
                _statusBanner.value = "Operation failed: ${err.localizedMessage ?: "Unknown error"}"
            }
            _isBusy.value = false
        }
    }

    private fun queryDisplayNameAndSize(context: Context, uri: Uri): Pair<String, Long> {
        var name = "Document.pdf"
        var size = 0L
        context.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
                val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                val sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE)
                if (nameIdx >= 0) name = cursor.getString(nameIdx) ?: name
                if (sizeIdx >= 0) size = cursor.getLong(sizeIdx)
            }
        }
        return name to size
    }

    override fun onCleared() {
        super.onCleared()
        ttsManager.shutdown()
        renderEngine.close()
    }

    class Factory(private val app: VajraPdfApplication) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return MainViewModel(app) as T
        }
    }
}
