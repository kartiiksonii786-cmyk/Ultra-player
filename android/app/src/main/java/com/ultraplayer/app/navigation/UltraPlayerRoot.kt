package com.ultraplayer.app.navigation

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import kotlinx.coroutines.launch

enum class MainDestination(val label: String) {
    VIDEOS("Videos"),
    MUSIC("Music"),
    BROWSER("Browser"),
    VAULT("Vault")
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun UltraPlayerRoot() {
    val pagerState = rememberPagerState(initialPage = 0) { MainDestination.entries.size }
    val scope = rememberCoroutineScope()

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("ULTRA PLAYER") },
                actions = {
                    IconButton(onClick = { /* Open File Manager modal */ }) {
                        Icon(Icons.Outlined.Folder, contentDescription = "File Manager")
                    }
                    IconButton(onClick = { /* Open Downloads modal */ }) {
                        Icon(Icons.Outlined.Download, contentDescription = "Downloads")
                    }
                    IconButton(onClick = { /* Open Settings modal */ }) {
                        Icon(Icons.Outlined.Settings, contentDescription = "Settings")
                    }
                }
            )
        },
        bottomBar = {
            NavigationBar {
                MainDestination.entries.forEachIndexed { index, dest ->
                    val icon = when (dest) {
                        MainDestination.VIDEOS -> Icons.Outlined.VideoLibrary
                        MainDestination.MUSIC -> Icons.Outlined.MusicNote
                        MainDestination.BROWSER -> Icons.Outlined.Public
                        MainDestination.VAULT -> Icons.Outlined.Lock
                    }
                    NavigationBarItem(
                        selected = pagerState.currentPage == index,
                        onClick = { scope.launch { pagerState.animateScrollToPage(index) } },
                        icon = { Icon(icon, contentDescription = dest.label) },
                        label = { Text(dest.label) }
                    )
                }
            }
        }
    ) { padding ->
        HorizontalPager(
            state = pagerState,
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            beyondViewportPageCount = 1
        ) { page ->
            when (MainDestination.entries[page]) {
                MainDestination.VIDEOS -> Text("Videos library connected to MediaStore")
                MainDestination.MUSIC -> Text("Music player connected to Media3 AudioPlaybackService")
                MainDestination.BROWSER -> Text("WebView multi-tab browser")
                MainDestination.VAULT -> Text("AES-256-GCM Keystore encrypted private vault")
            }
        }
    }
}
