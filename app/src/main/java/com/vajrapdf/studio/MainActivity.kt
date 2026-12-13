package com.vajrapdf.studio

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Build
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Draw
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.vajrapdf.studio.ui.screens.HomeScreen
import com.vajrapdf.studio.ui.screens.PdfViewerScreen
import com.vajrapdf.studio.ui.screens.SignatureStudioScreen
import com.vajrapdf.studio.ui.screens.ToolkitScreen
import com.vajrapdf.studio.ui.theme.VajraPdfTheme
import com.vajrapdf.studio.viewmodel.MainViewModel

class MainActivity : ComponentActivity() {

    private val viewModel: MainViewModel by viewModels {
        MainViewModel.Factory(application as VajraPdfApplication)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        handleIncomingPdfIntent(intent)

        setContent {
            val prefs by viewModel.preferences.collectAsState()
            val statusBanner by viewModel.statusBanner.collectAsState()
            val isFullScreen by viewModel.isFullScreen.collectAsState()
            val pendingEdit by viewModel.pendingEditedPdf.collectAsState()

            val navController = rememberNavController()
            val snackbarHostState = remember { SnackbarHostState() }

            var customFileName by remember(pendingEdit) {
                mutableStateOf(pendingEdit?.suggestedName ?: "VajraPDF_Edited.pdf")
            }

            val saveAsLauncher = rememberLauncherForActivityResult(
                contract = ActivityResultContracts.CreateDocument("application/pdf")
            ) { outputUri ->
                if (outputUri != null) {
                    viewModel.savePendingEditToSaf(outputUri, customFileName)
                }
            }

            LaunchedEffect(statusBanner) {
                statusBanner?.let { msg ->
                    snackbarHostState.showSnackbar(msg)
                    viewModel.clearStatusBanner()
                }
            }

            VajraPdfTheme(darkTheme = prefs.appDarkTheme) {
                val navBackStack by navController.currentBackStackEntryAsState()
                val currentRoute = navBackStack?.destination?.route ?: "home"
                val hideBottomBar = isFullScreen && currentRoute == "viewer"

                Scaffold(
                    snackbarHost = { SnackbarHost(snackbarHostState) },
                    bottomBar = {
                        if (!hideBottomBar) {
                            NavigationBar {
                                NavigationBarItem(
                                    selected = currentRoute == "home",
                                    onClick = { navController.navigate("home") { launchSingleTop = true } },
                                    icon = { Icon(Icons.Rounded.Home, contentDescription = "Home") },
                                    label = { Text("Home") }
                                )
                                NavigationBarItem(
                                    selected = currentRoute == "viewer",
                                    onClick = { navController.navigate("viewer") { launchSingleTop = true } },
                                    icon = { Icon(Icons.Rounded.Description, contentDescription = "Reader") },
                                    label = { Text("Reader") }
                                )
                                NavigationBarItem(
                                    selected = currentRoute == "sign",
                                    onClick = { navController.navigate("sign") { launchSingleTop = true } },
                                    icon = { Icon(Icons.Rounded.Draw, contentDescription = "E-Sign") },
                                    label = { Text("E-Sign") }
                                )
                                NavigationBarItem(
                                    selected = currentRoute == "tools",
                                    onClick = { navController.navigate("tools") { launchSingleTop = true } },
                                    icon = { Icon(Icons.Rounded.Build, contentDescription = "Toolkit") },
                                    label = { Text("Toolkit") }
                                )
                            }
                        }
                    }
                ) { innerPadding ->
                    Box(modifier = Modifier.padding(innerPadding)) {
                        NavHost(navController = navController, startDestination = "home") {
                            composable("home") {
                                HomeScreen(
                                    viewModel = viewModel,
                                    onNavigateToViewer = { navController.navigate("viewer") },
                                    onNavigateToSign = { navController.navigate("sign") },
                                    onNavigateToToolkit = { navController.navigate("tools") }
                                )
                            }
                            composable("viewer") {
                                PdfViewerScreen(viewModel = viewModel)
                            }
                            composable("sign") {
                                SignatureStudioScreen(
                                    viewModel = viewModel,
                                    onNavigateToViewer = { navController.navigate("viewer") }
                                )
                            }
                            composable("tools") {
                                ToolkitScreen(viewModel = viewModel)
                            }
                        }
                    }
                }

                // Global Instant Rename & Save Dialog triggered right after any edit
                pendingEdit?.let { edit ->
                    AlertDialog(
                        onDismissRequest = { viewModel.dismissPendingEdit() },
                        title = { Text("Rename & Save PDF", fontWeight = FontWeight.Bold) },
                        text = {
                            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                Text(edit.editSummary, style = MaterialTheme.typography.bodyMedium)
                                if (edit.originalBytes != null && edit.resultBytes != null) {
                                    Text(
                                        text = "Size: ${formatKb(edit.originalBytes)} → ${formatKb(edit.resultBytes)}",
                                        style = MaterialTheme.typography.labelLarge,
                                        fontWeight = FontWeight.SemiBold,
                                        color = MaterialTheme.colorScheme.primary
                                    )
                                } else if (edit.resultBytes != null) {
                                    Text(
                                        text = "Output Size: ${formatKb(edit.resultBytes)}",
                                        style = MaterialTheme.typography.labelMedium,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                OutlinedTextField(
                                    value = customFileName,
                                    onValueChange = { customFileName = it },
                                    label = { Text("File Name (.pdf)") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth()
                                )
                            }
                        },
                        confirmButton = {
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedButton(onClick = {
                                    val safe = if (customFileName.endsWith(".pdf", true)) customFileName else "$customFileName.pdf"
                                    saveAsLauncher.launch(safe)
                                }) {
                                    Text("Save As")
                                }
                                Button(onClick = {
                                    viewModel.savePendingEditLocallyAndShare(customFileName) { shareUri, name ->
                                        val shareIntent = Intent(Intent.ACTION_SEND).apply {
                                            type = "application/pdf"
                                            putExtra(Intent.EXTRA_STREAM, shareUri)
                                            putExtra(Intent.EXTRA_SUBJECT, name)
                                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                                        }
                                        startActivity(Intent.createChooser(shareIntent, "Share $name"))
                                    }
                                }) {
                                    Text("Save & Share")
                                }
                            }
                        },
                        dismissButton = {
                            TextButton(onClick = { viewModel.dismissPendingEdit() }) {
                                Text("Discard")
                            }
                        }
                    )
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIncomingPdfIntent(intent)
    }

    private fun handleIncomingPdfIntent(intent: Intent?) {
        if (intent?.action == Intent.ACTION_VIEW) {
            intent.data?.let { uri -> viewModel.openDocument(uri) }
        }
    }

    private fun formatKb(bytes: Long): String {
        return if (bytes < 1024L * 1024L) {
            "${(bytes / 1024L).coerceAtLeast(1L)} KB"
        } else {
            String.format("%.2f MB", bytes / (1024.0 * 1024.0))
        }
    }
}
