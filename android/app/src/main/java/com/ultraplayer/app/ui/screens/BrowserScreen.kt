package com.ultraplayer.app.ui.screens

import android.annotation.SuppressLint
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import com.ultraplayer.app.UltraPlayerApp
import com.ultraplayer.app.database.BookmarkEntity
import com.ultraplayer.app.database.DownloadEntity
import com.ultraplayer.app.database.HistoryEntity
import com.ultraplayer.app.downloads.DownloadHelper
import kotlinx.coroutines.launch
import java.net.URLEncoder
import java.util.UUID

private const val DEFAULT_HOME = "https://www.google.com"

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun BrowserScreen() {
    val context = LocalContext.current
    val dao = (context.applicationContext as UltraPlayerApp).database.dao()
    val scope = rememberCoroutineScope()

    var address by remember { mutableStateOf(DEFAULT_HOME) }
    var webViewRef by remember { mutableStateOf<WebView?>(null) }

    fun resolveInput(raw: String): String {
        val trimmed = raw.trim()
        return when {
            trimmed.startsWith("http://") || trimmed.startsWith("https://") -> trimmed
            trimmed.contains(".") && !trimmed.contains(" ") -> "https://$trimmed"
            else -> "https://www.google.com/search?q=${URLEncoder.encode(trimmed, "UTF-8")}"
        }
    }

    Column(modifier = Modifier.fillMaxSize()) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = { if (webViewRef?.canGoBack() == true) webViewRef?.goBack() }) {
                Icon(Icons.Outlined.ArrowBack, contentDescription = "Back")
            }
            IconButton(onClick = { if (webViewRef?.canGoForward() == true) webViewRef?.goForward() }) {
                Icon(Icons.Outlined.ArrowForward, contentDescription = "Forward")
            }
            OutlinedTextField(
                value = address,
                onValueChange = { address = it },
                singleLine = true,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.weight(1f)
            )
            IconButton(onClick = {
                val url = resolveInput(address)
                address = url
                webViewRef?.loadUrl(url)
            }) {
                Icon(Icons.Outlined.Search, contentDescription = "Go")
            }
            IconButton(onClick = {
                val currentUrl = webViewRef?.url ?: return@IconButton
                val currentTitle = webViewRef?.title ?: currentUrl
                scope.launch {
                    dao.upsertBookmark(
                        BookmarkEntity(UUID.randomUUID().toString(), currentTitle, currentUrl, System.currentTimeMillis())
                    )
                }
            }) {
                Icon(Icons.Outlined.BookmarkBorder, contentDescription = "Bookmark")
            }
            IconButton(onClick = {
                val currentUrl = webViewRef?.url ?: return@IconButton
                val fileName = currentUrl.substringAfterLast('/').substringBefore('?').ifBlank { "download-${System.currentTimeMillis()}" }
                val dlId = runCatching { DownloadHelper.enqueueDownload(context, currentUrl, fileName) }.getOrNull()
                if (dlId != null) {
                    scope.launch {
                        dao.upsertDownload(
                            DownloadEntity(UUID.randomUUID().toString(), dlId, currentUrl, fileName, "RUNNING", System.currentTimeMillis())
                        )
                    }
                }
            }) {
                Icon(Icons.Outlined.Download, contentDescription = "Download")
            }
        }

        AndroidView(
            factory = { ctx ->
                WebView(ctx).apply {
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    webViewClient = object : WebViewClient() {
                        override fun onPageFinished(view: WebView?, url: String?) {
                            super.onPageFinished(view, url)
                            if (url != null) {
                                address = url
                                val pageTitle = view?.title ?: url
                                scope.launch {
                                    dao.insertHistory(
                                        HistoryEntity(UUID.randomUUID().toString(), pageTitle, url, System.currentTimeMillis())
                                    )
                                }
                            }
                        }
                    }
                    setDownloadListener { url, _, _, _, _ ->
                        val name = url.substringAfterLast('/').substringBefore('?').ifBlank { "file-${System.currentTimeMillis()}" }
                        val dlId = runCatching { DownloadHelper.enqueueDownload(ctx, url, name) }.getOrNull()
                        if (dlId != null) {
                            scope.launch {
                                dao.upsertDownload(
                                    DownloadEntity(UUID.randomUUID().toString(), dlId, url, name, "RUNNING", System.currentTimeMillis())
                                )
                            }
                        }
                    }
                    loadUrl(DEFAULT_HOME)
                    webViewRef = this
                }
            },
            modifier = Modifier.weight(1f).fillMaxWidth()
        )
    }
}
