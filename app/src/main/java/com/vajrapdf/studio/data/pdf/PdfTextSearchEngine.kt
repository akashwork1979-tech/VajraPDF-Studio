package com.vajrapdf.studio.data.pdf

import android.content.Context
import android.net.Uri
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.pdmodel.interactive.action.PDActionGoTo
import com.tom_roush.pdfbox.pdmodel.interactive.documentnavigation.destination.PDPageDestination
import com.tom_roush.pdfbox.pdmodel.interactive.documentnavigation.outline.PDOutlineItem
import com.tom_roush.pdfbox.text.PDFTextStripper
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

data class SearchMatch(
    val pageIndex: Int,
    val matchIndexOnPage: Int,
    val snippet: String
)

data class OutlineEntry(
    val title: String,
    val pageIndex: Int,
    val depth: Int
)

class PdfTextSearchEngine(private val context: Context) {

    suspend fun extractAllPagesText(uri: Uri, password: String? = null): List<String> =
        withContext(Dispatchers.IO) {
            val pages = mutableListOf<String>()
            context.contentResolver.openInputStream(uri)?.use { stream ->
                val document = if (password.isNullOrEmpty()) {
                    PDDocument.load(stream)
                } else {
                    PDDocument.load(stream, password)
                }
                document.use { doc ->
                    val stripper = PDFTextStripper()
                    for (pageNum in 1..doc.numberOfPages) {
                        stripper.startPage = pageNum
                        stripper.endPage = pageNum
                        pages.add(stripper.getText(doc).trim())
                    }
                }
            }
            pages
        }

    fun searchInExtractedPages(pagesText: List<String>, query: String): List<SearchMatch> {
        val trimmed = query.trim()
        if (trimmed.isEmpty()) return emptyList()
        val matches = mutableListOf<SearchMatch>()

        pagesText.forEachIndexed { pageIndex, text ->
            var startIndex = 0
            var countOnPage = 0
            while (true) {
                val foundAt = text.indexOf(trimmed, startIndex, ignoreCase = true)
                if (foundAt == -1) break
                val snippetStart = (foundAt - 32).coerceAtLeast(0)
                val snippetEnd = (foundAt + trimmed.length + 48).coerceAtMost(text.length)
                val snippet = text.substring(snippetStart, snippetEnd).replace("\\s+".toRegex(), " ")
                matches.add(SearchMatch(pageIndex, countOnPage, snippet))
                countOnPage++
                startIndex = foundAt + trimmed.length
            }
        }
        return matches
    }

    suspend fun extractOutline(uri: Uri): List<OutlineEntry> = withContext(Dispatchers.IO) {
        val entries = mutableListOf<OutlineEntry>()
        runCatching {
            context.contentResolver.openInputStream(uri)?.use { stream ->
                PDDocument.load(stream).use { doc ->
                    val root = doc.documentCatalog.documentOutline ?: return@use
                    collectOutlineItems(doc, root.firstChild, depth = 0, out = entries)
                }
            }
        }
        entries
    }

    private fun collectOutlineItems(
        doc: PDDocument,
        firstItem: PDOutlineItem?,
        depth: Int,
        out: MutableList<OutlineEntry>
    ) {
        var current = firstItem
        while (current != null) {
            val destination = current.destination ?: (current.action as? PDActionGoTo)?.destination
            val pageIndex = if (destination is PDPageDestination) {
                destination.retrievePageNumber().coerceAtLeast(0)
            } else {
                0
            }
            out.add(OutlineEntry(title = current.title ?: "Section", pageIndex = pageIndex, depth = depth))
            collectOutlineItems(doc, current.firstChild, depth + 1, out)
            current = current.nextSibling
        }
    }
}
