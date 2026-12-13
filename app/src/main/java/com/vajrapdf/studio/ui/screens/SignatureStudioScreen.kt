package com.vajrapdf.studio.ui.screens

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Typeface
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.vajrapdf.studio.data.pdf.SignaturePlacement
import com.vajrapdf.studio.viewmodel.MainViewModel
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private data class DrawStroke(
    val points: List<Offset>,
    val color: Color,
    val widthPx: Float
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SignatureStudioScreen(
    viewModel: MainViewModel,
    onNavigateToViewer: () -> Unit
) {
    val context = LocalContext.current
    val certInfo by viewModel.loadedCertInfo.collectAsState()
    val activePdf by viewModel.activePdf.collectAsState()
    var activeTab by remember { mutableIntStateOf(0) }

    // Draw tab states
    val strokes = remember { mutableStateListOf<DrawStroke>() }
    var currentPoints by remember { mutableStateOf<List<Offset>>(emptyList()) }
    var inkColor by remember { mutableStateOf(Color(0xFF0F172A)) }
    var strokeWidth by remember { mutableFloatStateOf(7f) }

    // Type/Stamp tab states
    var typedName by remember { mutableStateOf("A. Sharma") }
    var stampBadge by remember { mutableStateOf("VERIFIED") }

    // PKCS#12 tab states
    var certUri by remember { mutableStateOf<Uri?>(null) }
    var certPassword by remember { mutableStateOf("") }
    var signReason by remember { mutableStateOf("Approved & Digitally Signed") }
    var signLocation by remember { mutableStateOf("New Delhi, IN") }

    val imagePicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            context.contentResolver.openInputStream(uri)?.use { stream ->
                val bmp = BitmapFactory.decodeStream(stream)
                if (bmp != null) {
                    viewModel.saveSignatureToVault("Imported Seal PNG", "IMAGE", bmp)
                    onNavigateToViewer()
                }
            }
        }
    }

    val certPicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        certUri = uri
    }

    val savePkcs12Output = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")) { outUri ->
        val pdfUri = activePdf.uri
        val p12Uri = certUri
        if (outUri != null && pdfUri != null && p12Uri != null) {
            viewModel.signWithPkcs12(
                inputPdfUri = pdfUri,
                outputPdfUri = outUri,
                certUri = p12Uri,
                password = certPassword,
                reason = signReason,
                location = signLocation,
                placement = SignaturePlacement(activePdf.currentPage, 0.50f, 0.78f, 0.44f, 0.14f)
            )
            onNavigateToViewer()
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text("E-Sign Studio", fontWeight = FontWeight.Bold)
                        Text("टोकन / सिग्नेचर · Offline Vault", style = MaterialTheme.typography.labelSmall)
                    }
                }
            )
        }
    ) { padding ->
        Column(modifier = Modifier.fillMaxSize().padding(padding)) {
            TabRow(selectedTabIndex = activeTab) {
                Tab(selected = activeTab == 0, onClick = { activeTab = 0 }, text = { Text("Draw") })
                Tab(selected = activeTab == 1, onClick = { activeTab = 1 }, text = { Text("Type/Stamp") })
                Tab(selected = activeTab == 2, onClick = { activeTab = 2 }, text = { Text("PNG") })
                Tab(selected = activeTab == 3, onClick = { activeTab = 3 }, text = { Text("PKCS#12") })
            }

            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                when (activeTab) {
                    0 -> {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf(
                                "Black" to Color(0xFF0F172A),
                                "Blue" to Color(0xFF1D4ED8),
                                "Red" to Color(0xFFB91C1C)
                            ).forEach { (label, col) ->
                                FilterChip(
                                    selected = inkColor == col,
                                    onClick = { inkColor = col },
                                    label = { Text(label) }
                                )
                            }
                        }
                        Text("Pen Thickness: ${strokeWidth.toInt()} px", style = MaterialTheme.typography.labelMedium)
                        Slider(value = strokeWidth, onValueChange = { strokeWidth = it }, valueRange = 3f..18f)

                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(220.dp)
                                .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(14.dp))
                                .background(Color.White, RoundedCornerShape(14.dp))
                                .pointerInput(inkColor, strokeWidth) {
                                    detectDragGestures(
                                        onDragStart = { start -> currentPoints = listOf(start) },
                                        onDrag = { change, _ ->
                                            change.consume()
                                            currentPoints = currentPoints + change.position
                                        },
                                        onDragEnd = {
                                            if (currentPoints.isNotEmpty()) {
                                                strokes.add(DrawStroke(currentPoints, inkColor, strokeWidth))
                                            }
                                            currentPoints = emptyList()
                                        }
                                    )
                                }
                        ) {
                            Canvas(modifier = Modifier.fillMaxSize()) {
                                val allStrokes = strokes + if (currentPoints.isNotEmpty()) {
                                    listOf(DrawStroke(currentPoints, inkColor, strokeWidth))
                                } else emptyList()
                                allStrokes.forEach { st ->
                                    if (st.points.size > 1) {
                                        val path = Path().apply {
                                            moveTo(st.points.first().x, st.points.first().y)
                                            st.points.drop(1).forEach { lineTo(it.x, it.y) }
                                        }
                                        drawPath(
                                            path = path,
                                            color = st.color,
                                            style = Stroke(width = st.widthPx, cap = StrokeCap.Round, join = StrokeJoin.Round)
                                        )
                                    }
                                }
                            }
                        }

                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            OutlinedButton(onClick = { strokes.clear() }, modifier = Modifier.weight(1f)) {
                                Text("Clear")
                            }
                            Button(
                                onClick = {
                                    val bmp = renderStrokesToBitmap(strokes)
                                    viewModel.saveSignatureToVault("Handwritten Signature", "DRAW", bmp)
                                    onNavigateToViewer()
                                },
                                enabled = strokes.isNotEmpty(),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Use on PDF")
                            }
                        }
                    }

                    1 -> {
                        OutlinedTextField(
                            value = typedName,
                            onValueChange = { typedName = it },
                            label = { Text("Full Name / Initials") },
                            modifier = Modifier.fillMaxWidth()
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf("VERIFIED", "APPROVED", "CONFIDENTIAL").forEach { badge ->
                                FilterChip(
                                    selected = stampBadge == badge,
                                    onClick = { stampBadge = badge },
                                    label = { Text(badge) }
                                )
                            }
                        }
                        Button(
                            onClick = {
                                val bmp = renderTypedStampBitmap(typedName, stampBadge)
                                viewModel.saveSignatureToVault("$typedName ($stampBadge)", "TYPE_STAMP", bmp)
                                onNavigateToViewer()
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("Generate Stamp & Place on PDF")
                        }
                    }

                    2 -> {
                        Text("Import a transparent PNG handwritten signature or company rubber stamp directly from device storage.")
                        Button(
                            onClick = { imagePicker.launch(arrayOf("image/png", "image/jpeg")) },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("Pick PNG Signature from Device")
                        }
                    }

                    3 -> {
                        Text(
                            "Offline PKCS#12 (.pfx / .p12) Cryptographic Signing",
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.Bold
                        )
                        OutlinedButton(
                            onClick = { certPicker.launch(arrayOf("application/x-pkcs12", "*/*")) },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(if (certUri == null) "Select Local .pfx / .p12 Certificate" else "Certificate Selected ✓")
                        }
                        OutlinedTextField(
                            value = certPassword,
                            onValueChange = { certPassword = it },
                            label = { Text("Certificate Passphrase") },
                            visualTransformation = PasswordVisualTransformation(),
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = signReason,
                            onValueChange = { signReason = it },
                            label = { Text("Signing Reason") },
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = signLocation,
                            onValueChange = { signLocation = it },
                            label = { Text("Location") },
                            modifier = Modifier.fillMaxWidth()
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(
                                onClick = { certUri?.let { viewModel.inspectPkcs12(it, certPassword) } },
                                enabled = certUri != null,
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Verify Cert")
                            }
                            Button(
                                onClick = { savePkcs12Output.launch("cryptosigned_${activePdf.displayName.ifEmpty { "document.pdf" }}") },
                                enabled = certUri != null && activePdf.uri != null,
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Sign Active PDF")
                            }
                        }
                        certInfo?.let { info ->
                            Card(modifier = Modifier.fillMaxWidth()) {
                                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Text("Signer: ${info.subjectCn}", fontWeight = FontWeight.SemiBold)
                                    Text("Issuer: ${info.issuerCn}", style = MaterialTheme.typography.bodySmall)
                                    Text("Valid Until: ${info.validUntilFormatted}", style = MaterialTheme.typography.bodySmall)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

private fun renderStrokesToBitmap(strokes: List<DrawStroke>): Bitmap {
    val bmp = Bitmap.createBitmap(720, 300, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bmp)
    strokes.forEach { st ->
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = st.color.toArgb()
            strokeWidth = st.widthPx
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }
        val path = android.graphics.Path()
        st.points.firstOrNull()?.let { path.moveTo(it.x, it.y) }
        st.points.drop(1).forEach { path.lineTo(it.x, it.y) }
        canvas.drawPath(path, paint)
    }
    return bmp
}

private fun renderTypedStampBitmap(name: String, badge: String): Bitmap {
    val bmp = Bitmap.createBitmap(640, 220, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bmp)
    val namePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = android.graphics.Color.parseColor("#0F172A")
        textSize = 68f
        typeface = Typeface.create(Typeface.SERIF, Typeface.ITALIC)
    }
    val metaPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = android.graphics.Color.parseColor("#0F766E")
        textSize = 26f
        typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
    }
    val dateStr = SimpleDateFormat("dd MMM yyyy · HH:mm", Locale.getDefault()).format(Date())
    canvas.drawText(name, 28f, 108f, namePaint)
    canvas.drawText("$badge · $dateStr", 28f, 174f, metaPaint)
    return bmp
}
