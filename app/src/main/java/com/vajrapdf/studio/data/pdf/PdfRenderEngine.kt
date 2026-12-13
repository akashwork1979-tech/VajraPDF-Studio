package com.vajrapdf.studio.data.pdf

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.util.LruCache
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.Closeable

class PdfRenderEngine(private val context: Context) : Closeable {

    private val renderMutex = Mutex()
    private var fileDescriptor: ParcelFileDescriptor? = null
    private var pdfRenderer: PdfRenderer? = null

    private val maxCacheKb = (Runtime.getRuntime().maxMemory() / 1024L / 8L).toInt().coerceAtLeast(16 * 1024)
    private val bitmapCache = object : LruCache<String, Bitmap>(maxCacheKb) {
        override fun sizeOf(key: String, value: Bitmap): Int = value.byteCount / 1024
    }

    val pageCount: Int
        get() = pdfRenderer?.pageCount ?: 0

    suspend fun openUri(uri: Uri): Result<Int> = withContext(Dispatchers.IO) {
        renderMutex.withLock {
            runCatching {
                closeInternal()
                val pfd = context.contentResolver.openFileDescriptor(uri, "r")
                    ?: error("Unable to open PDF descriptor via Storage Access Framework")
                fileDescriptor = pfd
                pdfRenderer = PdfRenderer(pfd)
                pdfRenderer!!.pageCount
            }
        }
    }

    suspend fun renderPage(
        pageIndex: Int,
        targetWidthPx: Int,
        isThumbnail: Boolean = false
    ): Bitmap? = withContext(Dispatchers.IO) {
        val safeWidth = targetWidthPx.coerceIn(120, 2600)
        val cacheKey = "${pageIndex}_${safeWidth}_${isThumbnail}"
        bitmapCache.get(cacheKey)?.takeIf { !it.isRecycled }?.let { return@withContext it }

        renderMutex.withLock {
            val renderer = pdfRenderer ?: return@withLock null
            if (pageIndex < 0 || pageIndex >= renderer.pageCount) return@withLock null

            renderer.openPage(pageIndex).use { page ->
                val aspect = page.height.toFloat() / page.width.toFloat().coerceAtLeast(1f)
                val targetHeight = (safeWidth * aspect).toInt().coerceAtLeast(120)
                val bitmap = Bitmap.createBitmap(safeWidth, targetHeight, Bitmap.Config.ARGB_8888)
                Canvas(bitmap).drawColor(Color.WHITE)
                val mode = if (isThumbnail) {
                    PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY
                } else {
                    PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY
                }
                page.render(bitmap, null, null, mode)
                bitmapCache.put(cacheKey, bitmap)
                bitmap
            }
        }
    }

    private fun closeInternal() {
        bitmapCache.evictAll()
        runCatching { pdfRenderer?.close() }
        runCatching { fileDescriptor?.close() }
        pdfRenderer = null
        fileDescriptor = null
    }

    override fun close() {
        closeInternal()
    }
}
