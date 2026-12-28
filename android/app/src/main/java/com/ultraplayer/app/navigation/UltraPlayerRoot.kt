package com.ultraplayer.app.navigation

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import com.ultraplayer.app.settings.SettingsViewModel
import com.ultraplayer.app.ui.screens.*
import kotlinx.coroutines.launch

enum class MainDestination(val label: String) {
    VIDEOS("Videos"),
    MUSIC("Music"),
    BROWSER("Browser"),
    VAULT("Vault")
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun UltraPlayerRoot(settingsVm: SettingsViewModel) {
    val pagerState = rememberPagerState(initialPage = 0) { MainDestination.entries.size }
    val scope = rememberCoroutineScope()

    var showFiles by remember { mutableStateOf(false) }
    var showDownloads by remember { mutableStateOf(false) }
    var showSettings by remember { mutableStateOf(false) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("ULTRA PLAYER") },
                actions = {
                    IconButton(onClick = { showFiles = true }) {
                        Icon(Icons.Outlined.Folder, contentDescription = "File Manager")
                    }
                    IconButton(onClick = { showDownloads = true }) {
                        Icon(Icons.Outlined.Download, contentDescription = "Downloads")
                    }
                    IconButton(onClick = { showSettings = true }) {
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
                MainDestination.VIDEOS -> VideosScreen()
                MainDestination.MUSIC -> MusicScreen()
                MainDestination.BROWSER -> BrowserScreen()
                MainDestination.VAULT -> VaultScreen(isActivePage = pagerState.currentPage == page)
            }
        }
    }

    if (showFiles) FileManagerSheet(onDismiss = { showFiles = false })
    if (showDownloads) DownloadsSheet(onDismiss = { showDownloads = false })
    if (showSettings) SettingsSheet(settingsVm = settingsVm, onDismiss = { showSettings = false })
}
