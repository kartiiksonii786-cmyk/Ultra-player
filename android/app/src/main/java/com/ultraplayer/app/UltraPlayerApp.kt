package com.ultraplayer.app

import android.app.Application
import coil.ImageLoader
import coil.ImageLoaderFactory
import coil.decode.VideoFrameDecoder
import com.ultraplayer.app.database.UltraDatabase

class UltraPlayerApp : Application(), ImageLoaderFactory {
    val database: UltraDatabase by lazy { UltraDatabase.getInstance(this) }

    override fun newImageLoader(): ImageLoader {
        return ImageLoader.Builder(this)
            .components {
                add(VideoFrameDecoder.Factory())
            }
            .crossfade(true)
            .build()
    }
}
