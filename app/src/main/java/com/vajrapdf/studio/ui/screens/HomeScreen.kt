package com.vajrapdf.studio.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.CheckBox
import androidx.compose.material.icons.rounded.CheckBoxOutlineBlank
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCut
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.DesktopWindows
import androidx.compose.material.icons.rounded.Draw
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.MergeType
import androidx.compose.material.icons.rounded.PictureAsPdf
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.vajrapdf.studio.viewmodel.MainViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(
    viewModel: MainViewModel,
    onNavigateToViewer: () -> Unit,
    onNavigateToSign: () -> Unit,
    onNavigateToToolkit: () -> Unit
) {
    val context = LocalContext.current
    val recents by viewModel.recentPdfs.collectAsState()
    val bookmarks by viewModel.allBookmarks.collectAsState()
    val prefs by viewModel.preferences.collectAsState()
    var searchFilter by remember { mutableStateOf("") }
    var selectedTab by remember { mutableIntStateOf(0) }

    // Multi-Select State for Home Recent Files (Share & Merge)
    var isSelectionMode by remember { mutableStateOf(false) }
    val selectedUris = remember { mutableStateListOf<String>() }

    // Companion Windows Desktop USB DSC Transfer Dialog State
    var showWindowsTransferDialog by remember { mutableStateOf(false) }
    var windowsLanUrlInput by remember { mutableStateOf("") }

    val openPdfLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            viewModel.openDocument(uri)
            onNavigateToViewer()
        }
    }

    fun shareSelectedPdfs() {
        if (selectedUris.isEmpty()) return
        val uriList = ArrayList(selectedUris.map { Uri.parse(it) })
        val shareIntent = if (uriList.size == 1) {
            Intent(Intent.ACTION_SEND).apply {
                type = "application/pdf"
                putExtra(Intent.EXTRA_STREAM, uriList.first())
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
        } else {
            Intent(Intent.ACTION_SEND_MULTIPLE).apply {
                type = "application/pdf"
                putParcelableArrayListExtra(Intent.EXTRA_STREAM, uriList)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
        }
        context.startActivity(Intent.createChooser(shareIntent, "Share ${uriList.size} PDF(s)"))
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    if (isSelectionMode) {
                        Text("${selectedUris.size} Selected", fontWeight = FontWeight.Bold)
                    } else {
                        Column {
                            Text("VajraPDF Studio", fontWeight = FontWeight.Bold)
                            Text(
                                "100% Offline Reader & E-Sign",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                },
                actions = {
                    if (isSelectionMode) {
                        IconButton(onClick = {
                            selectedUris.clear()
                            isSelectionMode = false
                        }) {
                            Icon(Icons.Rounded.Close, contentDescription = "Exit multi-select")
                        }
                    } else {
                        TextButton(onClick = { isSelectionMode = true }) {
                            Text("Select")
                        }
                        IconButton(onClick = { viewModel.setAppDarkTheme(!prefs.appDarkTheme) }) {
                            Icon(
                                imageVector = if (prefs.appDarkTheme) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                                contentDescription = "Toggle theme"
                            )
                        }
                    }
                }
            )
        },
        floatingActionButton = {
            if (!isSelectionMode) {
                ExtendedFloatingActionButton(
                    onClick = { openPdfLauncher.launch(arrayOf("application/pdf")) },
                    icon = { Icon(Icons.Rounded.FolderOpen, contentDescription = null) },
                    text = { Text("Open PDF") }
                )
            }
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 16.dp)
        ) {
            // Contextual Multi-Select Action Bar (Share or Merge Selected)
            if (isSelectionMode) {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = MaterialTheme.colorScheme.primaryContainer,
                    modifier = Modifier.fillMaxWidth().padding(bottom = 12.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedButton(
                            onClick = { shareSelectedPdfs() },
                            enabled = selectedUris.isNotEmpty(),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Rounded.Share, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Share (${selectedUris.size})")
                        }
                        Button(
                            onClick = {
                                val uris = selectedUris.map { Uri.parse(it) }
                                viewModel.stageMergePdfsForRename(uris, "Merged_${uris.size}_Files")
                                selectedUris.clear()
                                isSelectionMode = false
                            },
                            enabled = selectedUris.size >= 2,
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Rounded.MergeType, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Merge (${selectedUris.size})")
                        }
                    }
                }
            }

            OutlinedTextField(
                value = searchFilter,
                onValueChange = { searchFilter = it },
                modifier = Modifier.fillMaxWidth(),
                placeholder = { Text("Filter recent files...") },
                leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                singleLine = true,
                shape = RoundedCornerShape(14.dp)
            )

            Spacer(Modifier.height(14.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                QuickActionTile(
                    modifier = Modifier.weight(1f),
                    icon = Icons.Rounded.Draw,
                    label = "E-Sign",
                    onClick = onNavigateToSign
                )
                QuickActionTile(
                    modifier = Modifier.weight(1f),
                    icon = Icons.Rounded.MergeType,
                    label = "Merge",
                    onClick = onNavigateToToolkit
                )
                QuickActionTile(
                    modifier = Modifier.weight(1f),
                    icon = Icons.Rounded.ContentCut,
                    label = "Split",
                    onClick = onNavigateToToolkit
                )
                QuickActionTile(
                    modifier = Modifier.weight(1f),
                    icon = Icons.Rounded.DesktopWindows,
                    label = "Win DSC",
                    onClick = { showWindowsTransferDialog = true }
                )
            }

            Spacer(Modifier.height(16.dp))

            TabRow(selectedTabIndex = selectedTab) {
                Tab(selected = selectedTab == 0, onClick = { selectedTab = 0 }, text = { Text("Recent (${recents.size})") })
                Tab(selected = selectedTab == 1, onClick = { selectedTab = 1 }, text = { Text("Bookmarks (${bookmarks.size})") })
            }

            if (selectedTab == 0) {
                val filtered = recents.filter { it.displayName.contains(searchFilter, ignoreCase = true) }
                if (filtered.isEmpty()) {
                    Column(
                        modifier = Modifier.fillMaxSize().padding(32.dp),
                        verticalArrangement = Arrangement.Center,
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Icon(Icons.Rounded.PictureAsPdf, contentDescription = null, modifier = Modifier.size(48.dp))
                        Spacer(Modifier.height(12.dp))
                        Text("No local PDFs opened yet", style = MaterialTheme.typography.titleMedium)
                        Text(
                            "Tap Open PDF to pick any document securely from device storage.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                } else {
                    LazyColumn(
                        contentPadding = PaddingValues(vertical = 10.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        items(filtered, key = { it.uriString }) { item ->
                            val isChecked = selectedUris.contains(item.uriString)
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable {
                                        if (isSelectionMode) {
                                            if (isChecked) selectedUris.remove(item.uriString)
                                            else selectedUris.add(item.uriString)
                                        } else {
                                            viewModel.openDocument(Uri.parse(item.uriString))
                                            onNavigateToViewer()
                                        }
                                    }
                                    .padding(vertical = 12.dp, horizontal = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                if (isSelectionMode) {
                                    Icon(
                                        imageVector = if (isChecked) Icons.Rounded.CheckBox else Icons.Rounded.CheckBoxOutlineBlank,
                                        contentDescription = "Select file",
                                        tint = MaterialTheme.colorScheme.primary
                                    )
                                } else {
                                    Icon(
                                        Icons.Rounded.PictureAsPdf,
                                        contentDescription = null,
                                        tint = MaterialTheme.colorScheme.primary
                                    )
                                }
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        item.displayName,
                                        style = MaterialTheme.typography.bodyLarge,
                                        fontWeight = FontWeight.Medium,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        "${item.pageCount} pages · ${formatFileSize(item.fileSizeBytes)}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                            HorizontalDivider()
                        }
                    }
                }
            } else {
                LazyColumn(contentPadding = PaddingValues(vertical = 10.dp)) {
                    items(bookmarks, key = { it.id }) { bm ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable {
                                    viewModel.openDocument(Uri.parse(bm.documentUri))
                                    viewModel.setCurrentPage(bm.pageIndex)
                                    onNavigateToViewer()
                                }
                                .padding(vertical = 12.dp, horizontal = 4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Icon(Icons.Rounded.Bookmark, contentDescription = null, tint = MaterialTheme.colorScheme.tertiary)
                            Column(modifier = Modifier.weight(1f)) {
                                Text(bm.documentName, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(bm.label, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                        HorizontalDivider()
                    }
                }
            }
        }
    }

    if (showWindowsTransferDialog) {
        AlertDialog(
            onDismissRequest = { showWindowsTransferDialog = false },
            title = { Text("Import from Windows USB DSC", fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        "USB DSC Token signing runs on Windows 10/11 PC. Import your signed PDF here via USB/File Picker or Local Wi-Fi QR link (zero cloud upload):",
                        style = MaterialTheme.typography.bodySmall
                    )
                    OutlinedButton(
                        onClick = {
                            showWindowsTransferDialog = false
                            openPdfLauncher.launch(arrayOf("application/pdf"))
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Rounded.FolderOpen, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Import via USB / File Storage")
                    }
                    HorizontalDivider()
                    OutlinedTextField(
                        value = windowsLanUrlInput,
                        onValueChange = { windowsLanUrlInput = it },
                        label = { Text("Windows Local Wi-Fi Link (192.168.x.x)") },
                        placeholder = { Text("http://192.168.1.10:49321/ukh-transfer/download?token=...") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (windowsLanUrlInput.isNotBlank()) {
                            val url = windowsLanUrlInput.trim()
                            showWindowsTransferDialog = false
                            viewModel.importSignedPdfFromWindowsLan(url) {
                                onNavigateToViewer()
                            }
                        }
                    },
                    enabled = windowsLanUrlInput.isNotBlank()
                ) {
                    Text("Import via LAN")
                }
            },
            dismissButton = {
                TextButton(onClick = { showWindowsTransferDialog = false }) {
                    Text("Close")
                }
            }
        )
    }
}

@Composable
private fun QuickActionTile(
    modifier: Modifier = Modifier,
    icon: ImageVector,
    label: String,
    onClick: () -> Unit
) {
    Card(
        modifier = modifier.clickable(onClick = onClick),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
    ) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(vertical = 14.dp, horizontal = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Icon(icon, contentDescription = label, tint = MaterialTheme.colorScheme.primary)
            Text(label, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
        }
    }
}

private fun formatFileSize(bytes: Long): String {
    return when {
        bytes < 1024L -> "$bytes B"
        bytes < 1024L * 1024L -> "${bytes / 1024} KB"
        else -> String.format("%.1f MB", bytes / (1024.0 * 1024.0))
    }
}
