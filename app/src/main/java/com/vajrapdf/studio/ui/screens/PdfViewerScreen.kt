package com.vajrapdf.studio.ui.screens

import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.BookmarkAdd
import androidx.compose.material.icons.rounded.Build
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.ChevronLeft
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Compress
import androidx.compose.material.icons.rounded.ContentCut
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.FormatListBulleted
import androidx.compose.material.icons.rounded.Fullscreen
import androidx.compose.material.icons.rounded.FullscreenExit
import androidx.compose.material.icons.rounded.MergeType
import androidx.compose.material.icons.rounded.Numbers
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.RecordVoiceOver
import androidx.compose.material.icons.rounded.RotateRight
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material.icons.rounded.SwapHoriz
import androidx.compose.material.icons.rounded.SwapVert
import androidx.compose.material.icons.rounded.ZoomIn
import androidx.compose.material.icons.rounded.ZoomOut
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.SmallFloatingActionButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.vajrapdf.studio.data.local.FitMode
import com.vajrapdf.studio.data.local.ReadingColorMode
import com.vajrapdf.studio.data.local.ScrollAxis
import com.vajrapdf.studio.data.pdf.SignaturePlacement
import com.vajrapdf.studio.viewmodel.MainViewModel
import kotlin.math.roundToInt

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PdfViewerScreen(viewModel: MainViewModel) {
    val context = LocalContext.current
    val docState by viewModel.activePdf.collectAsState()
    val prefs by viewModel.preferences.collectAsState()
    val tts by viewModel.ttsState.collectAsState()
    val isFullScreen by viewModel.isFullScreen.collectAsState()

    var zoomScale by remember { mutableFloatStateOf(1f) }
    var panOffset by remember { mutableStateOf(Offset.Zero) }
    var showSearchBar by remember { mutableStateOf(false) }
    var showTtsBar by remember { mutableStateOf(false) }
    var showOutlineSheet by remember { mutableStateOf(false) }
    var showGoToPageDialog by remember { mutableStateOf(false) }
    var goToPageInput by remember { mutableStateOf("") }
    var showQuickToolsSheet by remember { mutableStateOf(false) }

    // In-Viewer Quick Tools Sheet inputs
    var splitRangeInput by remember { mutableStateOf("1-2") }
    var customTargetKbInput by remember { mutableStateOf("200") }
    var quickWatermarkInput by remember { mutableStateOf("CONFIDENTIAL") }

    // Interactive signature placement coordinates (ratios 0f..1f)
    var sigXRatio by remember { mutableFloatStateOf(0.55f) }
    var sigYRatio by remember { mutableFloatStateOf(0.75f) }
    var sigWidthRatio by remember { mutableFloatStateOf(0.32f) }
    var pageViewportSize by remember { mutableStateOf(IntSize(1, 1)) }

    var currentPageBitmap by remember { mutableStateOf<Bitmap?>(null) }

    // Exit full-screen cleanly if user navigates away
    DisposableEffect(Unit) {
        onDispose { viewModel.setFullScreen(false) }
    }

    val pickMergeExtraPdfs = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenMultipleDocuments()
    ) { extraUris: List<Uri> ->
        val currentUri = docState.uri
        if (currentUri != null && extraUris.isNotEmpty()) {
            val baseName = docState.displayName.removeSuffix(".pdf")
            viewModel.stageMergePdfsForRename(listOf(currentUri) + extraUris, "Merged_$baseName")
            showQuickToolsSheet = false
        }
    }

    fun shareActivePdf() {
        val uri = docState.uri ?: return
        val shareIntent = Intent(Intent.ACTION_SEND).apply {
            type = "application/pdf"
            putExtra(Intent.EXTRA_STREAM, uri)
            putExtra(Intent.EXTRA_SUBJECT, docState.displayName)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(Intent.createChooser(shareIntent, "Share ${docState.displayName}"))
    }

    LaunchedEffect(docState.uri, docState.currentPage, zoomScale) {
        if (docState.uri != null && docState.pageCount > 0) {
            val targetWidth = (1080 * zoomScale.coerceAtMost(2.2f)).toInt()
            currentPageBitmap = viewModel.renderPage(docState.currentPage, targetWidth)
        }
    }

    val colorFilter = remember(prefs.colorMode) {
        when (prefs.colorMode) {
            ReadingColorMode.NORMAL -> null
            ReadingColorMode.NIGHT -> ColorFilter.colorMatrix(
                ColorMatrix(
                    floatArrayOf(
                        -1f, 0f, 0f, 0f, 240f,
                        0f, -1f, 0f, 0f, 240f,
                        0f, 0f, -1f, 0f, 240f,
                        0f, 0f, 0f, 1f, 0f
                    )
                )
            )
            ReadingColorMode.SEPIA -> ColorFilter.colorMatrix(
                ColorMatrix(
                    floatArrayOf(
                        0.95f, 0.08f, 0.02f, 0f, 0f,
                        0.04f, 0.90f, 0.02f, 0f, 0f,
                        0.02f, 0.04f, 0.76f, 0f, 0f,
                        0f, 0f, 0f, 1f, 0f
                    )
                )
            )
        }
    }

    Scaffold(
        topBar = {
            if (!isFullScreen) {
                TopAppBar(
                    title = {
                        Text(
                            text = docState.displayName.ifEmpty { "PDF Viewer" },
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            style = MaterialTheme.typography.titleMedium
                        )
                    },
                    actions = {
                        IconButton(onClick = { viewModel.setFullScreen(true) }) {
                            Icon(Icons.Rounded.Fullscreen, contentDescription = "Full Screen Reader")
                        }
                        IconButton(onClick = { showQuickToolsSheet = true }) {
                            Icon(Icons.Rounded.Build, contentDescription = "PDF Quick Tools")
                        }
                        IconButton(onClick = { shareActivePdf() }) {
                            Icon(Icons.Rounded.Share, contentDescription = "Share PDF")
                        }
                    }
                )
            }
        }
    ) { padding ->
        if (docState.uri == null) {
            Box(modifier = Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                Text("Open any PDF from Home to view, search, listen, sign, or edit.")
            }
            return@Scaffold
        }

        Box(modifier = Modifier.fillMaxSize().padding(padding)) {
            Column(modifier = Modifier.fillMaxSize()) {
                // Dedicated Individual Feature Buttons Strip (Hidden in Full Screen)
                if (!isFullScreen) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState())
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        AssistChip(
                            onClick = {
                                goToPageInput = (docState.currentPage + 1).toString()
                                showGoToPageDialog = true
                            },
                            leadingIcon = { Icon(Icons.Rounded.Numbers, contentDescription = null, modifier = Modifier.size(16.dp)) },
                            label = { Text("Page ${docState.currentPage + 1}/${docState.pageCount}") }
                        )
                        AssistChip(
                            onClick = { viewModel.setFullScreen(true) },
                            leadingIcon = { Icon(Icons.Rounded.Fullscreen, contentDescription = null, modifier = Modifier.size(16.dp)) },
                            label = { Text("Full Screen") }
                        )
                        AssistChip(
                            onClick = { showQuickToolsSheet = true },
                            leadingIcon = { Icon(Icons.Rounded.Build, contentDescription = null, modifier = Modifier.size(16.dp)) },
                            label = { Text("PDF Tools") }
                        )
                        AssistChip(
                            onClick = { zoomScale = (zoomScale - 0.5f).coerceAtLeast(1f) },
                            leadingIcon = { Icon(Icons.Rounded.ZoomOut, contentDescription = null, modifier = Modifier.size(16.dp)) },
                            label = { Text("-") }
                        )
                        AssistChip(
                            onClick = { zoomScale = (zoomScale + 0.5f).coerceAtMost(5f) },
                            leadingIcon = { Icon(Icons.Rounded.ZoomIn, contentDescription = null, modifier = Modifier.size(16.dp)) },
                            label = { Text("${String.format("%.1f", zoomScale)}x") }
                        )
                        AssistChip(
                            onClick = {
                                val nextMode = when (prefs.colorMode) {
                                    ReadingColorMode.NORMAL -> ReadingColorMode.NIGHT
                                    ReadingColorMode.NIGHT -> ReadingColorMode.SEPIA
                                    ReadingColorMode.SEPIA -> ReadingColorMode.NORMAL
                                }
                                viewModel.setColorMode(nextMode)
                            },
                            leadingIcon = { Icon(Icons.Rounded.DarkMode, contentDescription = null, modifier = Modifier.size(16.dp)) },
                            label = {
                                Text(
                                    when (prefs.colorMode) {
                                        ReadingColorMode.NORMAL -> "Day"
                                        ReadingColorMode.NIGHT -> "Night"
                                        ReadingColorMode.SEPIA -> "Sepia"
                                    }
                                )
                            }
                        )
                        AssistChip(
                            onClick = { showSearchBar = !showSearchBar },
                            leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null, modifier = Modifier.size(16.dp)) },
                            label = { Text("Search") }
                        )
                        AssistChip(
                            onClick = { showTtsBar = !showTtsBar },
                            leadingIcon = { Icon(Icons.Rounded.RecordVoiceOver, contentDescription = null, modifier = Modifier.size(16.dp)) },
                            label = { Text("TTS Audio") }
                        )
                        AssistChip(
                            onClick = { viewModel.toggleBookmarkForCurrentPage() },
                            leadingIcon = { Icon(Icons.Rounded.BookmarkAdd, contentDescription = null, modifier = Modifier.size(16.dp)) },
                            label = { Text("Bookmark") }
                        )
                        AssistChip(
                            onClick = { viewModel.stageRotateCurrentPageForRename(90) },
                            leadingIcon = { Icon(Icons.Rounded.RotateRight, contentDescription = null, modifier = Modifier.size(16.dp)) },
                            label = { Text("Rotate 90°") }
                        )
                        AssistChip(
                            onClick = { showOutlineSheet = true },
                            leadingIcon = { Icon(Icons.Rounded.FormatListBulleted, contentDescription = null, modifier = Modifier.size(16.dp)) },
                            label = { Text("TOC") }
                        )
                    }
                }

                if (!isFullScreen && showSearchBar) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        OutlinedTextField(
                            value = docState.searchQuery,
                            onValueChange = { viewModel.searchInDocument(it) },
                            modifier = Modifier.weight(1f),
                            placeholder = { Text("Search inside PDF...") },
                            singleLine = true
                        )
                        if (docState.searchMatches.isNotEmpty()) {
                            Text("${docState.activeMatchIndex + 1}/${docState.searchMatches.size}")
                            IconButton(onClick = { viewModel.navigateSearchMatch(-1) }) {
                                Icon(Icons.Rounded.ChevronLeft, contentDescription = "Previous match")
                            }
                            IconButton(onClick = { viewModel.navigateSearchMatch(1) }) {
                                Icon(Icons.Rounded.ChevronRight, contentDescription = "Next match")
                            }
                        }
                        IconButton(onClick = { showSearchBar = false }) {
                            Icon(Icons.Rounded.Close, contentDescription = "Close search")
                        }
                    }
                }

                if (!isFullScreen && showTtsBar) {
                    Surface(tonalElevation = 2.dp, modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            IconButton(onClick = { viewModel.pauseOrResumeTts() }) {
                                Icon(
                                    if (tts.isSpeaking) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                                    contentDescription = "Play or Pause TTS"
                                )
                            }
                            IconButton(onClick = { viewModel.stopTts() }) {
                                Icon(Icons.Rounded.Stop, contentDescription = "Stop TTS")
                            }
                            FilterChip(
                                selected = prefs.ttsLanguageTag.startsWith("en"),
                                onClick = { viewModel.setTtsLanguage("en-US") },
                                label = { Text("English") }
                            )
                            FilterChip(
                                selected = prefs.ttsLanguageTag.startsWith("hi"),
                                onClick = { viewModel.setTtsLanguage("hi-IN") },
                                label = { Text("हिन्दी") }
                            )
                            Spacer(Modifier.weight(1f))
                            FilterChip(
                                selected = true,
                                onClick = {
                                    val nextSpeed = when {
                                        prefs.ttsSpeed < 1.0f -> 1.0f
                                        prefs.ttsSpeed < 1.25f -> 1.25f
                                        prefs.ttsSpeed < 1.5f -> 1.5f
                                        else -> 0.75f
                                    }
                                    viewModel.setTtsSpeed(nextSpeed)
                                },
                                label = { Text("${prefs.ttsSpeed}x") }
                            )
                        }
                    }
                }

                // Main 100% Pinch-to-Zoom, Double-Tap Zoom & Tap-to-Exit FullScreen Viewport
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .background(if (prefs.colorMode == ReadingColorMode.NIGHT) Color(0xFF0E1113) else Color(0xFFE5E9EC))
                        .pointerInput(Unit) {
                            detectTransformGestures { _, pan, zoom, _ ->
                                val newScale = (zoomScale * zoom).coerceIn(1f, 5f)
                                zoomScale = newScale
                                panOffset = if (newScale > 1f) panOffset + pan else Offset.Zero
                            }
                        }
                        .pointerInput(isFullScreen) {
                            detectTapGestures(
                                onTap = {
                                    if (isFullScreen) viewModel.setFullScreen(false)
                                },
                                onDoubleTap = {
                                    if (zoomScale > 1.2f) {
                                        zoomScale = 1f
                                        panOffset = Offset.Zero
                                    } else {
                                        zoomScale = 2.5f
                                    }
                                }
                            )
                        },
                    contentAlignment = Alignment.Center
                ) {
                    currentPageBitmap?.let { bmp ->
                        Box(
                            modifier = Modifier
                                .graphicsLayer(
                                    scaleX = zoomScale,
                                    scaleY = zoomScale,
                                    translationX = panOffset.x,
                                    translationY = panOffset.y
                                )
                                .onSizeChanged { pageViewportSize = it }
                        ) {
                            Image(
                                bitmap = bmp.asImageBitmap(),
                                contentDescription = "PDF Page ${docState.currentPage + 1}",
                                modifier = Modifier.fillMaxWidth(),
                                contentScale = if (prefs.fitMode == FitMode.FIT_WIDTH) ContentScale.FillWidth else ContentScale.Fit,
                                colorFilter = colorFilter
                            )

                            // Draggable Signature Placement Overlay
                            docState.pendingSignatureBitmap?.let { sigBmp ->
                                val offsetX = (sigXRatio * pageViewportSize.width).roundToInt()
                                val offsetY = (sigYRatio * pageViewportSize.height).roundToInt()
                                Box(
                                    modifier = Modifier
                                        .offset { IntOffset(offsetX, offsetY) }
                                        .border(2.dp, MaterialTheme.colorScheme.primary, RoundedCornerShape(6.dp))
                                        .background(Color.White.copy(alpha = 0.85f), RoundedCornerShape(6.dp))
                                        .pointerInput(pageViewportSize) {
                                            detectDragGestures { change, dragAmount ->
                                                change.consume()
                                                if (pageViewportSize.width > 0 && pageViewportSize.height > 0) {
                                                    sigXRatio = (sigXRatio + dragAmount.x / pageViewportSize.width).coerceIn(0f, 0.82f)
                                                    sigYRatio = (sigYRatio + dragAmount.y / pageViewportSize.height).coerceIn(0f, 0.88f)
                                                }
                                            }
                                        }
                                        .padding(4.dp)
                                ) {
                                    Image(
                                        bitmap = sigBmp.asImageBitmap(),
                                        contentDescription = "Draggable signature",
                                        modifier = Modifier.width(140.dp).height(60.dp),
                                        contentScale = ContentScale.Fit
                                    )
                                }
                            }
                        }
                    }
                }

                // Signature Commit Action Bar (Triggers Instant Rename & Save Dialog)
                if (!isFullScreen && docState.pendingSignatureBitmap != null) {
                    Surface(color = MaterialTheme.colorScheme.primaryContainer, modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                "Drag signature to position",
                                modifier = Modifier.weight(1f),
                                style = MaterialTheme.typography.labelLarge
                            )
                            Button(onClick = {
                                viewModel.stageVisualSignatureForRename(
                                    SignaturePlacement(
                                        pageIndex = docState.currentPage,
                                        xRatio = sigXRatio.coerceIn(0f, 0.9f),
                                        yRatio = sigYRatio.coerceIn(0f, 0.9f),
                                        widthRatio = sigWidthRatio.coerceIn(0.15f, 0.65f),
                                        heightRatio = (sigWidthRatio * 0.42f).coerceIn(0.06f, 0.30f)
                                    )
                                )
                            }) {
                                Icon(Icons.Rounded.Check, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(4.dp))
                                Text("Save Signed PDF")
                            }
                        }
                    }
                }

                // Bottom Page-Jump Scrubber & Thumbnail Strip (Hidden in Full Screen)
                if (!isFullScreen) {
                    Surface(tonalElevation = 3.dp, modifier = Modifier.fillMaxWidth()) {
                        Column(modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                TextButton(onClick = {
                                    goToPageInput = (docState.currentPage + 1).toString()
                                    showGoToPageDialog = true
                                }) {
                                    Text(
                                        "Page ${docState.currentPage + 1} / ${docState.pageCount} (Go to Page)",
                                        style = MaterialTheme.typography.labelLarge,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                }
                                IconButton(onClick = {
                                    val nextAxis = if (prefs.scrollAxis == ScrollAxis.VERTICAL) ScrollAxis.HORIZONTAL else ScrollAxis.VERTICAL
                                    viewModel.setScrollAxis(nextAxis)
                                }) {
                                    Icon(
                                        if (prefs.scrollAxis == ScrollAxis.VERTICAL) Icons.Rounded.SwapVert else Icons.Rounded.SwapHoriz,
                                        contentDescription = "Toggle Vertical/Horizontal Scroll"
                                    )
                                }
                            }
                            if (docState.pageCount > 1) {
                                Slider(
                                    value = docState.currentPage.toFloat(),
                                    onValueChange = { viewModel.setCurrentPage(it.roundToInt()) },
                                    valueRange = 0f..(docState.pageCount - 1).toFloat()
                                )
                            }
                            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                items((0 until docState.pageCount).toList()) { pageIdx ->
                                    val isSelected = pageIdx == docState.currentPage
                                    Surface(
                                        shape = RoundedCornerShape(6.dp),
                                        color = if (isSelected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surfaceVariant,
                                        modifier = Modifier.clickable { viewModel.setCurrentPage(pageIdx) }
                                    ) {
                                        Text(
                                            text = "${pageIdx + 1}",
                                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                            color = if (isSelected) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurfaceVariant,
                                            style = MaterialTheme.typography.labelSmall
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Floating Exit Full-Screen Button when in 100% Full-Screen Mode
            if (isFullScreen) {
                SmallFloatingActionButton(
                    onClick = { viewModel.setFullScreen(false) },
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .padding(16.dp),
                    containerColor = MaterialTheme.colorScheme.surface.copy(alpha = 0.88f)
                ) {
                    Icon(Icons.Rounded.FullscreenExit, contentDescription = "Exit Full Screen")
                }
            }
        }
    }

    // Separate Go to Page Dialog
    if (showGoToPageDialog) {
        AlertDialog(
            onDismissRequest = { showGoToPageDialog = false },
            title = { Text("Go to Page") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Enter page number (1 to ${docState.pageCount}):")
                    OutlinedTextField(
                        value = goToPageInput,
                        onValueChange = { goToPageInput = it.filter { ch -> ch.isDigit() } },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        label = { Text("Page No.") },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(onClick = {
                    val target = goToPageInput.toIntOrNull()
                    if (target != null && target in 1..docState.pageCount) {
                        viewModel.setCurrentPage(target - 1)
                        showGoToPageDialog = false
                    }
                }) {
                    Text("Jump")
                }
            },
            dismissButton = {
                TextButton(onClick = { showGoToPageDialog = false }) { Text("Cancel") }
            }
        )
    }

    // In-Viewer Quick Actions / PDF Tools Bottom Sheet
    if (showQuickToolsSheet) {
        ModalBottomSheet(onDismissRequest = { showQuickToolsSheet = false }) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text("PDF Quick Actions", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                Text(
                    "${docState.displayName} · ${docState.pageCount} pages",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                // 1. Custom Target KB Compress
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Icon(Icons.Rounded.Compress, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                            Text("Custom KB Compress", fontWeight = FontWeight.SemiBold)
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf("100", "200", "500").forEach { preset ->
                                FilterChip(
                                    selected = customTargetKbInput == preset,
                                    onClick = { customTargetKbInput = preset },
                                    label = { Text("$preset KB") }
                                )
                            }
                        }
                        OutlinedTextField(
                            value = customTargetKbInput,
                            onValueChange = { customTargetKbInput = it.filter { ch -> ch.isDigit() } },
                            label = { Text("Target Size (KB)") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                        Button(
                            onClick = {
                                val kb = customTargetKbInput.toIntOrNull() ?: 200
                                showQuickToolsSheet = false
                                viewModel.stageCustomKbCompression(kb)
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("Compress to ~${customTargetKbInput.ifEmpty { "200" }} KB")
                        }
                    }
                }

                // 2. Split / Extract from Open PDF
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Icon(Icons.Rounded.ContentCut, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                            Text("Split / Extract Pages", fontWeight = FontWeight.SemiBold)
                        }
                        OutlinedTextField(
                            value = splitRangeInput,
                            onValueChange = { splitRangeInput = it },
                            label = { Text("Page range (e.g. 1-3, 5)") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                        Button(
                            onClick = {
                                showQuickToolsSheet = false
                                viewModel.stageInViewerSplit(splitRangeInput)
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("Extract Selected Pages")
                        }
                    }
                }

                // 3. Merge Another PDF + Watermark + Share
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    OutlinedButton(
                        onClick = { pickMergeExtraPdfs.launch(arrayOf("application/pdf")) },
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Rounded.MergeType, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Merge PDF")
                    }
                    OutlinedButton(
                        onClick = {
                            showQuickToolsSheet = false
                            shareActivePdf()
                        },
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Rounded.Share, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Share")
                    }
                }

                HorizontalDivider()

                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = quickWatermarkInput,
                        onValueChange = { quickWatermarkInput = it },
                        label = { Text("Watermark text") },
                        singleLine = true,
                        modifier = Modifier.weight(1f)
                    )
                    Button(onClick = {
                        showQuickToolsSheet = false
                        viewModel.stageWatermarkForRename(quickWatermarkInput, addPageNumbers = true)
                    }) {
                        Text("Stamp")
                    }
                }

                Spacer(Modifier.height(24.dp))
            }
        }
    }

    if (showOutlineSheet) {
        ModalBottomSheet(onDismissRequest = { showOutlineSheet = false }) {
            Column(modifier = Modifier.fillMaxWidth().padding(16.dp)) {
                Text("Table of Contents & Display", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(10.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FitMode.entries.forEach { mode ->
                        FilterChip(
                            selected = prefs.fitMode == mode,
                            onClick = { viewModel.setFitMode(mode) },
                            label = { Text(if (mode == FitMode.FIT_WIDTH) "Fit Width" else "Fit Page") }
                        )
                    }
                }
                Spacer(Modifier.height(12.dp))
                if (docState.outline.isEmpty()) {
                    Text("No embedded Table of Contents in this PDF.", style = MaterialTheme.typography.bodySmall)
                } else {
                    LazyColumn {
                        items(docState.outline) { item ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable {
                                        viewModel.setCurrentPage(item.pageIndex)
                                        showOutlineSheet = false
                                    }
                                    .padding(vertical = 10.dp, horizontal = (item.depth * 14).dp)
                            ) {
                                Text(item.title, modifier = Modifier.weight(1f))
                                Text("P.${item.pageIndex + 1}", style = MaterialTheme.typography.labelSmall)
                            }
                        }
                    }
                }
                Spacer(Modifier.height(24.dp))
            }
        }
    }
}
