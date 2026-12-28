package com.ultraplayer.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.viewmodel.compose.viewModel
import com.ultraplayer.app.navigation.UltraPlayerRoot
import com.ultraplayer.app.settings.SettingsViewModel
import com.ultraplayer.app.ui.theme.UltraPlayerTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            val settingsVm: SettingsViewModel = viewModel()
            val themeMode by settingsVm.themeMode.collectAsState()
            UltraPlayerTheme(themeMode = themeMode) {
                Surface(modifier = Modifier.fillMaxSize()) {
                    UltraPlayerRoot(settingsVm = settingsVm)
                }
            }
        }
    }
}
