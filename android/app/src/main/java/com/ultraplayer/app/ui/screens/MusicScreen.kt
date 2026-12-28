package com.ultraplayer.app.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import com.ultraplayer.app.UltraPlayerApp
import com.ultraplayer.app.database.PlaylistEntity
import com.ultraplayer.app.media.LocalAudio
import com.ultraplayer.app.media.MediaScanner
import com.ultraplayer.app.media.formatDurationMs
import kotlinx.coroutines.launch
import java.util.UUID

@Composable
fun MusicScreen() {
    val context = LocalContext.current
    val dao = (context.applicationContext as UltraPlayerApp).database.dao()
    val scope = rememberCoroutineScope()

    var tracks by remember { mutableStateOf<List<LocalAudio>>(emptyList()) }
    var currentIndex by remember { mutableIntStateOf(-1) }
    var isPlaying by remember { mutableStateOf(false) }
    var shuffle by remember { mutableStateOf(false) }
    var repeatAll by remember { mutableStateOf(false) }
    var newPlaylistName by remember { mutableStateOf("") }
    val playlists by dao.observePlaylists().collectAsState(initial = emptyList())

    val player = remember { ExoPlayer.Builder(context).build() }
    DisposableEffect(Unit) {
        onDispose { player.release() }
    }

    LaunchedEffect(Unit) {
        tracks = MediaScanner.queryAudio(context)
    }

    fun playAt(index: Int) {
        if (index !in tracks.indices) return
        currentIndex = index
        val track = tracks[index]
        player.setMediaItem(MediaItem.fromUri(track.uri))
        player.prepare()
        player.playWhenReady = true
        isPlaying = true
    }

    val currentTrack = tracks.getOrNull(currentIndex)

    Column(modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp, vertical = 12.dp)) {
        Card(shape = RoundedCornerShape(20.dp), modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    text = currentTrack?.title ?: "Nothing playing",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = currentTrack?.let { "${it.artist} · ${it.album}" } ?: "Tap a song below",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(Modifier.height(10.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    IconButton(onClick = { shuffle = !shuffle }) {
                        Icon(
                            Icons.Outlined.Shuffle,
                            contentDescription = "Shuffle",
                            tint = if (shuffle) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    IconButton(onClick = { if (tracks.isNotEmpty()) playAt((currentIndex - 1 + tracks.size) % tracks.size) }) {
                        Icon(Icons.Outlined.SkipPrevious, contentDescription = "Previous")
                    }
                    FilledIconButton(onClick = {
                        if (currentTrack == null && tracks.isNotEmpty()) playAt(0)
                        else if (player.isPlaying) { player.pause(); isPlaying = false }
                        else { player.play(); isPlaying = true }
                    }) {
                        Icon(if (isPlaying) Icons.Outlined.Pause else Icons.Outlined.PlayArrow, contentDescription = "Play/Pause")
                    }
                    IconButton(onClick = {
                        if (tracks.isNotEmpty()) {
                            val next = if (shuffle) tracks.indices.random() else (currentIndex + 1) % tracks.size
                            if (repeatAll || shuffle || next > 0) playAt(next)
                        }
                    }) {
                        Icon(Icons.Outlined.SkipNext, contentDescription = "Next")
                    }
                    IconButton(onClick = { repeatAll = !repeatAll }) {
                        Icon(
                            Icons.Outlined.Repeat,
                            contentDescription = "Repeat",
                            tint = if (repeatAll) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }

        Spacer(Modifier.height(12.dp))
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(
                value = newPlaylistName,
                onValueChange = { newPlaylistName = it },
                placeholder = { Text("New playlist (${playlists.size})") },
                singleLine = true,
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.weight(1f)
            )
            Button(onClick = {
                val clean = newPlaylistName.trim()
                if (clean.isNotEmpty()) {
                    scope.launch {
                        dao.upsertPlaylist(PlaylistEntity(UUID.randomUUID().toString(), clean, "", System.currentTimeMillis()))
                    }
                    newPlaylistName = ""
                }
            }) {
                Text("Add")
            }
        }

        Spacer(Modifier.height(12.dp))
        if (tracks.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text("No local audio files found")
            }
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                itemsIndexed(tracks, key = { _, t -> t.id }) { idx, track ->
                    ListItem(
                        headlineContent = { Text(track.title, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                        supportingContent = { Text("${track.artist} · ${formatDurationMs(track.durationMs)}") },
                        leadingContent = {
                            Icon(
                                if (idx == currentIndex && isPlaying) Icons.Outlined.GraphicEq else Icons.Outlined.MusicNote,
                                contentDescription = null
                            )
                        },
                        modifier = Modifier.clickable { playAt(idx) }
                    )
                }
            }
        }
    }
}
