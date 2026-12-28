package com.ultraplayer.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

enum class ThemeMode { DARK, LIGHT, SYSTEM }

private val VioletPrimary = Color(0xFF8B5CF6)
private val VioletDark = Color(0xFF7C3AED)
private val VioletContainerDark = Color(0xFF2E1065)
private val VioletContainerLight = Color(0xFFEDE9FE)

private val DarkColors = darkColorScheme(
    primary = VioletPrimary,
    onPrimary = Color.White,
    primaryContainer = VioletContainerDark,
    background = Color(0xFF0B0B10),
    surface = Color(0xFF13131A),
    surfaceVariant = Color(0xFF1B1B25),
    onBackground = Color(0xFFF4F4F5),
    onSurface = Color(0xFFF4F4F5),
)

private val LightColors = lightColorScheme(
    primary = VioletDark,
    onPrimary = Color.White,
    primaryContainer = VioletContainerLight,
    background = Color(0xFFF6F6F9),
    surface = Color.White,
    surfaceVariant = Color(0xFFECECF2),
    onBackground = Color(0xFF18181B),
    onSurface = Color(0xFF18181B),
)

@Composable
fun UltraPlayerTheme(themeMode: ThemeMode, content: @Composable () -> Unit) {
    val isDark = when (themeMode) {
        ThemeMode.DARK -> true
        ThemeMode.LIGHT -> false
        ThemeMode.SYSTEM -> isSystemInDarkTheme()
    }
    MaterialTheme(
        colorScheme = if (isDark) DarkColors else LightColors,
        content = content
    )
}
