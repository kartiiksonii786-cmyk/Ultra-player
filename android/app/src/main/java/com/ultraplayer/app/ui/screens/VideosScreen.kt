package com.ultraplayer.app.ui.screens

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView
import coil.compose.AsyncImage
import com.ultraplayer.app.UltraPlayerApp
import com.ultraplayer.app.database.PlaybackPositionEntity
import com.ultraplayer.app.media.LocalVideo
import com.ultraplayer.app.media.MediaScanner
import com.ultraplayer.app.media.formatBytes
import com.ultraplayer.app.media.formatDurationMs
import com.ultraplayer.app.permissions.MediaPermissionHelper
import kotlinx.coroutines.launch

enum class VideoSort(val label: String) { DATE("Date"), NAME("Name"), SIZE("Size") }

@Composable
fun VideosScreen() {
    val context = LocalContext.current
    val dao = (context.applicationContext as UltraPlayerApp).database.dao()
    val scope = rememberCoroutineScope()

    var videos by remember { mutableStateOf<List<LocalVideo>>(emptyList()) }
    var search by remember { mutableStateOf("") }
    var sort by remember { mutableStateOf(VideoSort.DATE) }
    var activeVideo by remember { mutableStateOf<LocalVideo?>(null) }
    var hasLoaded by remember { mutableStateOf(false) }

    val refresh: () -> Unit = {
        scope.launch {
            videos = MediaScanner.queryVideos(context)
            hasLoaded = true
        }
    }

    val permLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { refresh() }

    LaunchedEffect(Unit) {
        permLauncher.launch(MediaPermissionHelper.requiredMediaPermissions())
    }

    val filtered = remember(videos, search, sort) {
        val base = if (search.isBlank()) videos else videos.filter { it.name.contains(search, ignoreCase = true) }
        when (sort) {
            VideoSort.NAME -> base.sortedBy { it.name.lowercase() }
            VideoSort.SIZE -> base.sortedByDescending { it.sizeBytes }
            VideoSort.DATE -> base.sortedByDescending { it.dateAddedSec }
        }
    }

    Column(modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp, vertical = 12.dp)) {
        OutlinedTextField(
            value = search,
            onValueChange = { search = it },
            placeholder = { Text("Search videos") },
            leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null) },
            singleLine = true,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            VideoSort.entries.forEach { option ->
                FilterChip(
                    selected = sort == option,
                    onClick = { sort = option },
                    label = { Text(option.label) }
                )
            }
            Spacer(Modifier.weight(1f))
            IconButton(onClick = refresh) {
                Icon(Icons.Outlined.Refresh, contentDescription = "Refresh videos")
            }
        }
        Spacer(Modifier.height(8.dp))

        if (hasLoaded && filtered.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Icon(Icons.Outlined.VideoLibrary, contentDescription = null, modifier = Modifier.size(48.dp))
                    Spacer(Modifier.height(8.dp))
                    Text("No local videos found")
                    Spacer(Modifier.height(8.dp))
                    Button(onClick = { permLauncher.launch(MediaPermissionHelper.requiredMediaPermissions()) }) {
                        Text("Grant Media Access")
                    }
                }
            }
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                items(filtered, key = { it.id }) { video ->
                    Card(
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth().clickable { activeVideo = video }
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            AsyncImage(
                                model = video.uri,
                                contentDescription = video.name,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .size(width = 112.dp, height = 64.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(Color.Black)
                            )
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = video.name,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Spacer(Modifier.height(4.dp))
                                Text(
                                    text = "${formatDurationMs(video.durationMs)} · ${formatBytes(video.sizeBytes)}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    activeVideo?.let { video ->
        Dialog(
            onDismissRequest = { activeVideo = null },
            properties = DialogProperties(usePlatformDefaultWidth = false)
        ) {
            val player = remember(video.uri) {
                ExoPlayer.Builder(context).build().apply {
                    setMediaItem(MediaItem.fromUri(video.uri))
                    prepare()
                    playWhenReady = true
                }
            }
            LaunchedEffect(video.uri) {
                val savedPos = dao.getPlaybackPosition(video.uri.toString())
                if (savedPos != null && savedPos > 2000L) {
                    player.seekTo(savedPos)
                }
            }
            DisposableEffect(player) {
                onDispose {
                    val pos = player.currentPosition
                    val dur = player.duration.coerceAtLeast(0L)
                    scope.launch {
                        dao.savePlaybackPosition(
                            PlaybackPositionEntity(video.uri.toString(), pos, dur, System.currentTimeMillis())
                        )
                    }
                    player.release()
                }
            }
            Box(modifier = Modifier.fillMaxSize().background(Color.Black)) {
                AndroidView(
                    factory = { ctx -> PlayerView(ctx).apply { this.player = player } },
                    modifier = Modifier.fillMaxSize()
                )
                IconButton(
                    onClick = { activeVideo = null },
                    modifier = Modifier.align(Alignment.TopEnd).padding(16.dp)
                ) {
                    Icon(Icons.Outlined.Close, contentDescription = "Close", tint = Color.White)
                }
            }
        }
    }
}
