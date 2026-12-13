package com.vajrapdf.studio.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.vajrapdf.studio.viewmodel.MainViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ToolkitScreen(viewModel: MainViewModel) {
    val activePdf by viewModel.activePdf.collectAsState()

    var mergeUris by remember { mutableStateOf<List<Uri>>(emptyList()) }
    var splitRange by remember { mutableStateOf("1-3") }
    var selectedImages by remember { mutableStateOf<List<Uri>>(emptyList()) }
    var targetKbInput by remember { mutableStateOf("200") }
    var pdfPassword by remember { mutableStateOf("") }
    var watermarkText by remember { mutableStateOf("CONFIDENTIAL") }
    var addPageNumbers by remember { mutableStateOf(true) }

    val pickMergePdfs = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        mergeUris = uris
    }
    val pickImages = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
        selectedImages = uris
    }
    val createImgPdf = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")) { out ->
        if (out != null && selectedImages.isNotEmpty()) viewModel.runImagesToPdf(selectedImages, out)
    }
    val createProtectedPdf = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")) { out ->
        val src = activePdf.uri
        if (out != null && src != null) viewModel.runProtectPdf(src, pdfPassword, pdfPassword, out)
    }
    val createUnlockedPdf = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")) { out ->
        val src = activePdf.uri
        if (out != null && src != null) viewModel.runUnlockPdf(src, pdfPassword, out)
    }

    Scaffold(
        topBar = { TopAppBar(title = { Text("Offline PDF Toolkit", fontWeight = FontWeight.Bold) }) }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // 1. Merge PDFs -> Instant Rename & Save Dialog
            ToolSectionCard("1. Merge Multiple PDFs") {
                Text("Selected: ${mergeUris.size} files", style = MaterialTheme.typography.bodySmall)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = { pickMergePdfs.launch(arrayOf("application/pdf")) }) {
                        Text("Pick PDFs")
                    }
                    Button(
                        onClick = { viewModel.stageMergePdfsForRename(mergeUris, "Merged_VajraPDF") },
                        enabled = mergeUris.size >= 2
                    ) {
                        Text("Merge & Rename")
                    }
                }
            }

            // 2. Split & Extract Pages -> Instant Rename & Save Dialog
            ToolSectionCard("2. Split & Extract Pages") {
                OutlinedTextField(
                    value = splitRange,
                    onValueChange = { splitRange = it },
                    label = { Text("Page range (e.g. 1-3, 5)") },
                    modifier = Modifier.fillMaxWidth()
                )
                Button(
                    onClick = { viewModel.stageInViewerSplit(splitRange) },
                    enabled = activePdf.uri != null
                ) {
                    Text("Extract & Rename")
                }
            }

            // 3. Image <-> PDF
            ToolSectionCard("3. Image to PDF & PDF to PNG") {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = { pickImages.launch(arrayOf("image/*")) }) {
                        Text("Pick Photos (${selectedImages.size})")
                    }
                    Button(
                        onClick = { createImgPdf.launch("photos_to_pdf.pdf") },
                        enabled = selectedImages.isNotEmpty()
                    ) {
                        Text("Make PDF")
                    }
                }
                OutlinedButton(
                    onClick = { activePdf.uri?.let { viewModel.runPdfToImages(it) } },
                    enabled = activePdf.uri != null
                ) {
                    Text("Export Active PDF Pages to PNG")
                }
            }

            // 4. Rotate Pages -> Instant Rename & Save Dialog
            ToolSectionCard("4. Rotate Active Page (90°)") {
                Button(
                    onClick = { viewModel.stageRotateCurrentPageForRename(90) },
                    enabled = activePdf.uri != null
                ) {
                    Text("Rotate 90° & Rename")
                }
            }

            // 5. Custom Target KB Compress -> Instant Rename & Save with Before/After Size
            ToolSectionCard("5. Custom KB Target Compression") {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("100", "200", "500").forEach { kb ->
                        FilterChip(
                            selected = targetKbInput == kb,
                            onClick = { targetKbInput = kb },
                            label = { Text("$kb KB") }
                        )
                    }
                }
                OutlinedTextField(
                    value = targetKbInput,
                    onValueChange = { targetKbInput = it.filter { ch -> ch.isDigit() } },
                    label = { Text("Custom Target Size (KB)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Button(
                    onClick = { viewModel.stageCustomKbCompression(targetKbInput.toIntOrNull() ?: 200) },
                    enabled = activePdf.uri != null
                ) {
                    Text("Compress to ~${targetKbInput.ifEmpty { "200" }} KB")
                }
            }

            // 6. AES-256 Protect & Unlock
            ToolSectionCard("6. AES-256 Password Protect & Unlock") {
                OutlinedTextField(
                    value = pdfPassword,
                    onValueChange = { pdfPassword = it },
                    label = { Text("Password") },
                    visualTransformation = PasswordVisualTransformation(),
                    modifier = Modifier.fillMaxWidth()
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = { createProtectedPdf.launch("protected.pdf") },
                        enabled = activePdf.uri != null && pdfPassword.isNotBlank()
                    ) {
                        Text("Lock PDF")
                    }
                    OutlinedButton(
                        onClick = { createUnlockedPdf.launch("unlocked.pdf") },
                        enabled = activePdf.uri != null && pdfPassword.isNotBlank()
                    ) {
                        Text("Unlock PDF")
                    }
                }
            }

            // 7. Watermark & Page Numbers -> Instant Rename & Save Dialog
            ToolSectionCard("7. Watermark & Automatic Page Numbers") {
                OutlinedTextField(
                    value = watermarkText,
                    onValueChange = { watermarkText = it },
                    label = { Text("Watermark text") },
                    modifier = Modifier.fillMaxWidth()
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("Add bottom page numbering")
                    Switch(checked = addPageNumbers, onCheckedChange = { addPageNumbers = it })
                }
                Button(
                    onClick = { viewModel.stageWatermarkForRename(watermarkText, addPageNumbers) },
                    enabled = activePdf.uri != null
                ) {
                    Text("Apply & Rename")
                }
            }

            Spacer(Modifier.height(24.dp))
        }
    }
}

@Composable
private fun ToolSectionCard(title: String, content: @Composable () -> Unit) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold)
            content()
        }
    }
}
