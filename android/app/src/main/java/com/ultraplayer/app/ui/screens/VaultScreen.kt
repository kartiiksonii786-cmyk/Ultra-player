package com.ultraplayer.app.ui.screens

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.ultraplayer.app.media.formatBytes
import com.ultraplayer.app.vault.VaultCryptoManager
import java.io.File
import java.util.UUID

@Composable
fun VaultScreen(isActivePage: Boolean) {
    val context = LocalContext.current
    val crypto = remember { VaultCryptoManager(context) }
    val vaultDir = remember { File(context.filesDir, "private_vault").apply { mkdirs() } }

    var pinConfigured by remember { mutableStateOf(crypto.isPinConfigured()) }
    var unlocked by remember { mutableStateOf(false) }
    var pinInput by remember { mutableStateOf("") }
    var confirmPin by remember { mutableStateOf("") }
    var errorText by remember { mutableStateOf("") }
    var files by remember { mutableStateOf<List<File>>(emptyList()) }

    fun reloadFiles() {
        files = vaultDir.listFiles()?.filter { it.extension == "upv" }?.sortedByDescending { it.lastModified() } ?: emptyList()
    }

    LaunchedEffect(isActivePage) {
        if (!isActivePage && unlocked) {
            unlocked = false
            pinInput = ""
            errorText = ""
        }
    }

    val importLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
            if (bytes != null) {
                crypto.encryptToVault(UUID.randomUUID().toString(), bytes)
                reloadFiles()
            }
        }
    }

    if (!unlocked) {
        Box(modifier = Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
            Card(shape = RoundedCornerShape(24.dp), modifier = Modifier.fillMaxWidth()) {
                Column(
                    modifier = Modifier.padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Icon(Icons.Outlined.Lock, contentDescription = null, modifier = Modifier.size(40.dp))
                    Text(
                        text = if (pinConfigured) "Unlock Private Vault" else "Set Vault PIN",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "Protected by Android Keystore AES-256-GCM encryption",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    OutlinedTextField(
                        value = pinInput,
                        onValueChange = { pinInput = it.filter(Char::isDigit).take(8) },
                        label = { Text("PIN (4–8 digits)") },
                        visualTransformation = PasswordVisualTransformation(),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    if (!pinConfigured) {
                        OutlinedTextField(
                            value = confirmPin,
                            onValueChange = { confirmPin = it.filter(Char::isDigit).take(8) },
                            label = { Text("Confirm PIN") },
                            visualTransformation = PasswordVisualTransformation(),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    if (errorText.isNotEmpty()) {
                        Text(errorText, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
                    }
                    Button(
                        onClick = {
                            errorText = ""
                            if (!pinConfigured) {
                                if (pinInput.length < 4) {
                                    errorText = "Enter at least 4 digits"
                                } else if (pinInput != confirmPin) {
                                    errorText = "PINs do not match"
                                } else {
                                    crypto.setPin(pinInput)
                                    pinConfigured = true
                                    unlocked = true
                                    pinInput = ""
                                    confirmPin = ""
                                    reloadFiles()
                                }
                            } else if (crypto.verifyPin(pinInput)) {
                                unlocked = true
                                pinInput = ""
                                reloadFiles()
                            } else {
                                errorText = "Incorrect PIN"
                            }
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(if (pinConfigured) "Unlock" else "Create Vault")
                    }
                }
            }
        }
        return
    }

    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
            Text("Private Vault (${files.size})", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
            TextButton(onClick = { unlocked = false }) { Text("Lock") }
            Button(onClick = { importLauncher.launch(arrayOf("*/*")) }) {
                Text("Import")
            }
        }
        Spacer(Modifier.height(12.dp))
        if (files.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text("No encrypted files yet")
            }
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                items(files, key = { it.name }) { file ->
                    Card(shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth()) {
                        ListItem(
                            headlineContent = { Text(file.nameWithoutExtension.take(12) + ".upv") },
                            supportingContent = { Text("Encrypted · ${formatBytes(file.length())}") },
                            leadingContent = { Icon(Icons.Outlined.EnhancedEncryption, contentDescription = null) },
                            trailingContent = {
                                IconButton(onClick = {
                                    crypto.deleteFromVault(file.nameWithoutExtension)
                                    reloadFiles()
                                }) {
                                    Icon(Icons.Outlined.Delete, contentDescription = "Delete")
                                }
                            }
                        )
                    }
                }
            }
        }
    }
}
