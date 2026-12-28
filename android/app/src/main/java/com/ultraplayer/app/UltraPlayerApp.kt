package com.ultraplayer.app

import android.app.Application
import com.ultraplayer.app.database.UltraDatabase

class UltraPlayerApp : Application() {
    val database: UltraDatabase by lazy { UltraDatabase.getInstance(this) }
}
