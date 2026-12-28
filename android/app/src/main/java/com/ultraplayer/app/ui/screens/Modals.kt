package com.ultraplayer.app.ui.screens

import android.content.Intent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.ultraplayer.app.UltraPlayerApp
import com.ultraplayer.app.installer.ApkInstallerHelper
import com.ultraplayer.app.settings.SettingsViewModel
import com.ultraplayer.app.ui.theme.ThemeMode
import kotlinx.coroutines.launch
import java.io.File

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FileManagerSheet(onDismiss: () -> Unit) {
    val context = LocalContext.current
    var statusMessage by remember { mutableStateOf("Pick any file or APK using Android Storage Access Framework.") }

    val openDoc = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        val name = uri.lastPathSegment ?: "selected-file"
        val mime = context.contentResolver.getType(uri) ?: "*/*"
        if (name.endsWith(".apk", ignoreCase = true) || mime == "application/vnd.android.package-archive") {
            val cacheApk = File(context.cacheDir, "shared/pending-install.apk").apply { parentFile?.mkdirs() }
            context.contentResolver.openInputStream(uri)?.use { input ->
                cacheApk.outputStream().use { out -> input.copyTo(out) }
            }
            val started = ApkInstallerHelper.launchSystemInstaller(context, cacheApk)
            statusMessage = if (started) "Opened Android package installer." else "Enable 'Install unknown apps' in system settings."
        } else {
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, mime)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            runCatching { context.startActivity(intent) }
                .onSuccess { statusMessage = "Opened $name" }
                .onFailure { statusMessage = "No compatible viewer app found for $mime" }
        }
    }

    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(modifier = Modifier.fillMaxWidth().padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("File Manager & APK Installer", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
            Text(statusMessage, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Button(
                onClick = { openDoc.launch(arrayOf("*/*")) },
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(Icons.Outlined.FolderOpen, contentDescription = null)
                Spacer(Modifier.width(8.dp))
                Text("Open Document / Media / APK")
            }
            Spacer(Modifier.height(16.dp))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DownloadsSheet(onDismiss: () -> Unit) {
    val context = LocalContext.current
    val dao = (context.applicationContext as UltraPlayerApp).database.dao()
    val downloads by dao.observeDownloads().collectAsState(initial = emptyList())

    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(modifier = Modifier.fillMaxWidth().padding(20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("Downloads (${downloads.size})", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
            if (downloads.isEmpty()) {
                Text("No downloads yet. Trigger downloads from the built-in browser.", style = MaterialTheme.typography.bodySmall)
            } else {
                LazyColumn(modifier = Modifier.heightIn(max = 320.dp)) {
                    items(downloads, key = { it.id }) { item ->
                        ListItem(
                            headlineContent = { Text(item.fileName) },
                            supportingContent = { Text(item.status) },
                            leadingContent = { Icon(Icons.Outlined.Download, contentDescription = null) }
                        )
                    }
                }
            }
            Spacer(Modifier.height(12.dp))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsSheet(settingsVm: SettingsViewModel, onDismiss: () -> Unit) {
    val context = LocalContext.current
    val dao = (context.applicationContext as UltraPlayerApp).database.dao()
    val scope = rememberCoroutineScope()
    val themeMode by settingsVm.themeMode.collectAsState()

    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(modifier = Modifier.fillMaxWidth().padding(20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Text("Settings", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
            Text("Theme", style = MaterialTheme.typography.labelLarge)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ThemeMode.entries.forEach { mode ->
                    FilterChip(
                        selected = themeMode == mode,
                        onClick = { settingsVm.setThemeMode(mode) },
                        label = { Text(mode.name.lowercase().replaceFirstChar(Char::uppercase)) }
                    )
                }
            }
            OutlinedButton(
                onClick = { scope.launch { dao.clearHistory() } },
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("Clear Browser History")
            }
            Text("ULTRA PLAYER · Version 1.0.0", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(12.dp))
        }
    }
}
