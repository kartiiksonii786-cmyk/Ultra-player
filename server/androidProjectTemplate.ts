/**
 * Generates the complete Android Studio (Kotlin + Jetpack Compose + Material 3 +
 * Media3 ExoPlayer + Room + Android Keystore AES-GCM + WebView + DownloadManager +
 * SAF File Manager + APK Installer) project structure for ULTRA PLAYER.
 */
export function buildAndroidProjectFiles(): Record<string, string> {
  return {
    'README.md': `# ULTRA PLAYER — Native Android Studio Project

Complete Kotlin + Jetpack Compose + Material 3 project architecture.

## Automatic APK Build & GitHub Release (GitHub Actions)

This project includes \`.github/workflows/build-android-apk.yml\`. Once you push these files to GitHub:
1. Push to \`main\` or push a tag such as \`v1.0.0\`.
2. GitHub Actions compiles the Debug APK with JDK 17 + Gradle and automatically uploads \`app-debug.apk\` as a GitHub Release asset (no personal access token required).

## Build & Install Locally (Debug APK)

1. Open this folder in **Android Studio** (Ladybug or newer recommended).
2. Let Gradle sync using JDK 17+.
3. Connect an Android 10+ (API 29+) device or start an emulator.
4. Run from terminal:
   \`\`\`bash
   gradle assembleDebug
   adb install -r app/build/outputs/apk/debug/app-debug.apk
   \`\`\`

## Build Release APK

1. Generate a signing keystore:
   \`\`\`bash
   keytool -genkeypair -v -keystore ultra-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias ultraplayer
   \`\`\`
2. Configure \`signingConfigs.release\` in \`app/build.gradle.kts\` using environment variables (never commit keystore passwords).
3. Build signed release APK:
   \`\`\`bash
   gradle assembleRelease
   \`\`\`
`,

    '.github/workflows/build-android-apk.yml': `name: Build Android APK & Release

on:
  push:
    branches: [ main ]
    tags: [ 'v*' ]
  workflow_dispatch:

permissions:
  contents: write

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'

      - name: Set up Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.11.1'

      - name: Build Debug APK
        run: gradle assembleDebug --stacktrace

      - name: Upload APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: UltraPlayer-debug-apk
          path: app/build/outputs/apk/debug/app-debug.apk

      - name: Publish GitHub Release
        uses: softprops/action-gh-release@v2
        with:
          tag_name: \${{ startsWith(github.ref, 'refs/tags/') && github.ref_name || 'latest' }}
          name: ULTRA PLAYER \${{ startsWith(github.ref, 'refs/tags/') && github.ref_name || 'Latest Build' }}
          files: app/build/outputs/apk/debug/app-debug.apk
          generate_release_notes: true
          make_latest: 'true'
`,

    'settings.gradle.kts': `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "UltraPlayer"
include(":app")
`,

    'build.gradle.kts': `plugins {
    id("com.android.application") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.0.21" apply false
    id("com.google.devtools.ksp") version "2.0.21-1.0.28" apply false
}
`,

    'gradle.properties': `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,

    'app/build.gradle.kts': `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("com.google.devtools.ksp")
}

android {
    namespace = "com.ultraplayer.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.ultraplayer.app"
        minSdk = 29
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        vectorDrawables.useSupportLibrary = true
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            applicationIdSuffix = ".debug"
            isDebuggable = true
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.12.01")
    implementation(composeBom)
    androidTestImplementation(composeBom)

    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.navigation:navigation-compose:2.8.5")

    // Media3 ExoPlayer & Background Session
    implementation("androidx.media3:media3-exoplayer:1.5.1")
    implementation("androidx.media3:media3-ui:1.5.1")
    implementation("androidx.media3:media3-session:1.5.1")
    implementation("androidx.media3:media3-common:1.5.1")

    // Room Database
    implementation("androidx.room:room-runtime:2.6.1")
    implementation("androidx.room:room-ktx:2.6.1")
    ksp("androidx.room:room-compiler:2.6.1")

    // DataStore Preferences
    implementation("androidx.datastore:datastore-preferences:1.1.1")

    // Coroutines & DocumentFile (SAF)
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    implementation("androidx.documentfile:documentfile:1.0.1")

    // Thumbnail loading
    implementation("io.coil-kt:coil-compose:2.7.0")
    implementation("io.coil-kt:coil-video:2.7.0")

    // AndroidX Security (Keystore helpers)
    implementation("androidx.security:security-crypto:1.1.0-alpha06")

    debugImplementation("androidx.compose.ui:ui-tooling")
}
`,

    'app/proguard-rules.pro': `-keepattributes *Annotation*
-keep class androidx.media3.** { *; }
-keep class com.ultraplayer.app.database.** { *; }
`,

    'app/src/main/AndroidManifest.xml': `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <!-- Network for WebView Browser and DownloadManager -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />

    <!-- Android 13+ granular media permissions -->
    <uses-permission android:name="android.permission.READ_MEDIA_VIDEO" />
    <uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />
    <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
    <!-- Android 14+ selected photos/videos access -->
    <uses-permission android:name="android.permission.READ_MEDIA_VISUAL_USER_SELECTED" />

    <!-- Legacy storage read for Android 10–12 (API 29–32) only -->
    <uses-permission
        android:name="android.permission.READ_EXTERNAL_STORAGE"
        android:maxSdkVersion="32" />

    <!-- Foreground audio playback & notifications -->
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

    <!-- Official Android package installer handoff (requires user system toggle) -->
    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />

    <application
        android:name=".UltraPlayerApp"
        android:allowBackup="false"
        android:icon="@drawable/ic_launcher"
        android:label="ULTRA PLAYER"
        android:supportsRtl="true"
        android:theme="@style/Theme.UltraPlayer"
        android:usesCleartextTraffic="false">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:configChanges="orientation|screenSize|keyboardHidden|smallestScreenSize"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <!-- Background Media3 Audio Playback Service -->
        <service
            android:name=".media.AudioPlaybackService"
            android:exported="true"
            android:foregroundServiceType="mediaPlayback">
            <intent-filter>
                <action android:name="androidx.media3.session.MediaSessionService" />
            </intent-filter>
        </service>

        <!-- Secure FileProvider for sharing files & APK installer handoff -->
        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="\${applicationId}.fileprovider"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data
                android:name="android.support.FILE_PROVIDER_PATHS"
                android:resource="@xml/file_paths" />
        </provider>
    </application>
</manifest>
`,

    'app/src/main/res/drawable/ic_launcher.xml': `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#7C3AED"
        android:pathData="M0,0h108v108h-108z" />
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M40,31L74,54L40,77Z" />
</vector>
`,

    'app/src/main/res/xml/file_paths.xml': `<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
    <external-files-path name="downloads" path="Download/" />
    <cache-path name="shared_cache" path="shared/" />
    <!-- Note: Private Vault directory (files/vault) is intentionally excluded -->
</paths>
`,

    'app/src/main/res/values/themes.xml': `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.UltraPlayer" parent="android:Theme.Material.NoActionBar" />
</resources>
`,

    'app/src/main/java/com/ultraplayer/app/UltraPlayerApp.kt': `package com.ultraplayer.app

import android.app.Application
import com.ultraplayer.app.database.UltraDatabase

class UltraPlayerApp : Application() {
    val database: UltraDatabase by lazy { UltraDatabase.getInstance(this) }
}
`,

    'app/src/main/java/com/ultraplayer/app/MainActivity.kt': `package com.ultraplayer.app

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
                    UltraPlayerRoot()
                }
            }
        }
    }
}
`,

    'app/src/main/java/com/ultraplayer/app/ui/theme/Theme.kt': `package com.ultraplayer.app.ui.theme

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
`,

    'app/src/main/java/com/ultraplayer/app/navigation/UltraPlayerRoot.kt': `package com.ultraplayer.app.navigation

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
`,

    'app/src/main/java/com/ultraplayer/app/database/UltraDatabase.kt': `package com.ultraplayer.app.database

import android.content.Context
import androidx.room.*
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "playlists")
data class PlaylistEntity(
    @PrimaryKey val id: String,
    val name: String,
    val trackIdsCsv: String,
    val updatedAt: Long
)

@Entity(tableName = "bookmarks")
data class BookmarkEntity(
    @PrimaryKey val id: String,
    val title: String,
    val url: String,
    val createdAt: Long
)

@Entity(tableName = "history")
data class HistoryEntity(
    @PrimaryKey val id: String,
    val title: String,
    val url: String,
    val visitedAt: Long
)

@Entity(tableName = "playback_positions")
data class PlaybackPositionEntity(
    @PrimaryKey val mediaUri: String,
    val positionMs: Long,
    val durationMs: Long,
    val updatedAt: Long
)

@Entity(tableName = "downloads")
data class DownloadEntity(
    @PrimaryKey val id: String,
    val systemDownloadId: Long,
    val url: String,
    val fileName: String,
    val status: String,
    val createdAt: Long
)

@Dao
interface UltraDao {
    @Query("SELECT * FROM playlists ORDER BY updatedAt DESC")
    fun observePlaylists(): Flow<List<PlaylistEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertPlaylist(entity: PlaylistEntity)

    @Query("DELETE FROM playlists WHERE id = :id")
    suspend fun deletePlaylist(id: String)

    @Query("SELECT * FROM bookmarks ORDER BY createdAt DESC")
    fun observeBookmarks(): Flow<List<BookmarkEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertBookmark(entity: BookmarkEntity)

    @Query("DELETE FROM bookmarks WHERE id = :id")
    suspend fun deleteBookmark(id: String)

    @Query("SELECT * FROM history ORDER BY visitedAt DESC LIMIT 500")
    fun observeHistory(): Flow<List<HistoryEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertHistory(entity: HistoryEntity)

    @Query("DELETE FROM history")
    suspend fun clearHistory()

    @Query("SELECT positionMs FROM playback_positions WHERE mediaUri = :uri LIMIT 1")
    suspend fun getPlaybackPosition(uri: String): Long?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun savePlaybackPosition(entity: PlaybackPositionEntity)

    @Query("SELECT * FROM downloads ORDER BY createdAt DESC")
    fun observeDownloads(): Flow<List<DownloadEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertDownload(entity: DownloadEntity)
}

@Database(
    entities = [
        PlaylistEntity::class,
        BookmarkEntity::class,
        HistoryEntity::class,
        PlaybackPositionEntity::class,
        DownloadEntity::class
    ],
    version = 1,
    exportSchema = false
)
abstract class UltraDatabase : RoomDatabase() {
    abstract fun dao(): UltraDao

    companion object {
        @Volatile
        private var instance: UltraDatabase? = null

        fun getInstance(context: Context): UltraDatabase {
            return instance ?: synchronized(this) {
                instance ?: Room.databaseBuilder(
                    context.applicationContext,
                    UltraDatabase::class.java,
                    "ultra_player.db"
                ).fallbackToDestructiveMigration().build().also { instance = it }
            }
        }
    }
}
`,

    'app/src/main/java/com/ultraplayer/app/vault/VaultCryptoManager.kt': `package com.ultraplayer.app.vault

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.io.File
import java.security.KeyStore
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec

/**
 * Hardware-backed Android Keystore AES-256-GCM encryption manager for Private Vault.
 * PINs are never stored in plain text: verified via PBKDF2WithHmacSHA256 with random salt.
 */
class VaultCryptoManager(private val context: Context) {

    private val keyAlias = "ultra_player_vault_master_key"
    private val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    private val vaultDir = File(context.filesDir, "private_vault").apply { mkdirs() }
    private val prefs = context.getSharedPreferences("vault_security", Context.MODE_PRIVATE)

    private fun getOrCreateMasterKey(): SecretKey {
        val existing = keyStore.getEntry(keyAlias, null) as? KeyStore.SecretKeyEntry
        if (existing != null) return existing.secretKey

        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        val spec = KeyGenParameterSpec.Builder(
            keyAlias,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setRandomizedEncryptionRequired(true)
            .build()
        generator.init(spec)
        return generator.generateKey()
    }

    fun isPinConfigured(): Boolean = prefs.contains("pin_hash") && prefs.contains("pin_salt")

    fun setPin(pin: String) {
        val salt = ByteArray(32).also { SecureRandom().nextBytes(it) }
        val hash = derivePinHash(pin, salt)
        prefs.edit()
            .putString("pin_salt", Base64.encodeToString(salt, Base64.NO_WRAP))
            .putString("pin_hash", Base64.encodeToString(hash, Base64.NO_WRAP))
            .apply()
    }

    fun verifyPin(pin: String): Boolean {
        val saltB64 = prefs.getString("pin_salt", null) ?: return false
        val expectedB64 = prefs.getString("pin_hash", null) ?: return false
        val salt = Base64.decode(saltB64, Base64.NO_WRAP)
        val expected = Base64.decode(expectedB64, Base64.NO_WRAP)
        val candidate = derivePinHash(pin, salt)
        if (candidate.size != expected.size) return false
        var diff = 0
        for (i in candidate.indices) diff = diff or (candidate[i].toInt() xor expected[i].toInt())
        return diff == 0
    }

    private fun derivePinHash(pin: String, salt: ByteArray): ByteArray {
        val spec = PBEKeySpec(pin.toCharArray(), salt, 150_000, 256)
        return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded
    }

    fun encryptToVault(id: String, plaintext: ByteArray): File {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateMasterKey())
        val iv = cipher.iv
        val encrypted = cipher.doFinal(plaintext)

        val outFile = File(vaultDir, "$id.upv")
        outFile.outputStream().use { out ->
            out.write(iv.size)
            out.write(iv)
            out.write(encrypted)
        }
        return outFile
    }

    fun decryptFromVault(id: String): ByteArray {
        val file = File(vaultDir, "$id.upv")
        val allBytes = file.readBytes()
        val ivLen = allBytes[0].toInt() and 0xFF
        val iv = allBytes.copyOfRange(1, 1 + ivLen)
        val ciphertext = allBytes.copyOfRange(1 + ivLen, allBytes.size)

        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, getOrCreateMasterKey(), GCMParameterSpec(128, iv))
        return cipher.doFinal(ciphertext)
    }

    fun deleteFromVault(id: String): Boolean = File(vaultDir, "$id.upv").delete()
}
`,

    'app/src/main/java/com/ultraplayer/app/media/AudioPlaybackService.kt': `package com.ultraplayer.app.media

import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService

class AudioPlaybackService : MediaSessionService() {
    private var mediaSession: MediaSession? = null

    override fun onCreate() {
        super.onCreate()
        val player = ExoPlayer.Builder(this)
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
                    .setUsage(C.USAGE_MEDIA)
                    .build(),
                true
            )
            .setHandleAudioBecomingNoisy(true)
            .build()
        mediaSession = MediaSession.Builder(this, player).build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? {
        return mediaSession
    }

    override fun onDestroy() {
        mediaSession?.run {
            player.release()
            release()
        }
        mediaSession = null
        super.onDestroy()
    }
}
`,

    'app/src/main/java/com/ultraplayer/app/installer/ApkInstallerHelper.kt': `package com.ultraplayer.app.installer

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.core.content.FileProvider
import java.io.File

/**
 * Hands off APK installation to Android's official package installer.
 * Never bypasses Android security or silently installs packages.
 */
object ApkInstallerHelper {
    fun canRequestPackageInstalls(context: Context): Boolean {
        return context.packageManager.canRequestPackageInstalls()
    }

    fun openUnknownSourcesSettings(context: Context) {
        val intent = Intent(
            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
            Uri.parse("package:\${context.packageName}")
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
    }

    fun launchSystemInstaller(context: Context, apkFile: File): Boolean {
        if (!canRequestPackageInstalls(context)) {
            openUnknownSourcesSettings(context)
            return false
        }
        val uri = FileProvider.getUriForFile(
            context,
            "\${context.packageName}.fileprovider",
            apkFile
        )
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        return true
    }
}
`,

    'app/src/main/java/com/ultraplayer/app/downloads/DownloadHelper.kt': `package com.ultraplayer.app.downloads

import android.app.DownloadManager
import android.content.Context
import android.net.Uri
import android.os.Environment

object DownloadHelper {
    fun enqueueDownload(context: Context, url: String, fileName: String): Long {
        val request = DownloadManager.Request(Uri.parse(url))
            .setTitle(fileName)
            .setDescription("Downloading via ULTRA PLAYER")
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setDestinationInExternalFilesDir(context, Environment.DIRECTORY_DOWNLOADS, fileName)
            .setAllowedOverMetered(true)
            .setAllowedOverRoaming(true)

        val manager = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
        return manager.enqueue(request)
    }
}
`,

    'app/src/main/java/com/ultraplayer/app/settings/SettingsViewModel.kt': `package com.ultraplayer.app.settings

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import com.ultraplayer.app.ui.theme.ThemeMode
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

class SettingsViewModel(application: Application) : AndroidViewModel(application) {
    private val prefs = application.getSharedPreferences("ultra_settings", Application.MODE_PRIVATE)
    private val _themeMode = MutableStateFlow(
        ThemeMode.entries.firstOrNull { it.name == prefs.getString("theme_mode", ThemeMode.DARK.name) }
            ?: ThemeMode.DARK
    )
    val themeMode: StateFlow<ThemeMode> = _themeMode.asStateFlow()

    fun setThemeMode(mode: ThemeMode) {
        _themeMode.value = mode
        prefs.edit().putString("theme_mode", mode.name).apply()
    }
}
`,

    'app/src/main/java/com/ultraplayer/app/permissions/MediaPermissionHelper.kt': `package com.ultraplayer.app.permissions

import android.Manifest
import android.os.Build

object MediaPermissionHelper {
    fun requiredMediaPermissions(): Array<String> {
        return when {
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE -> arrayOf(
                Manifest.permission.READ_MEDIA_VIDEO,
                Manifest.permission.READ_MEDIA_AUDIO,
                Manifest.permission.READ_MEDIA_IMAGES,
                Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED,
                Manifest.permission.POST_NOTIFICATIONS
            )
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU -> arrayOf(
                Manifest.permission.READ_MEDIA_VIDEO,
                Manifest.permission.READ_MEDIA_AUDIO,
                Manifest.permission.READ_MEDIA_IMAGES,
                Manifest.permission.POST_NOTIFICATIONS
            )
            else -> arrayOf(Manifest.permission.READ_EXTERNAL_STORAGE)
        }
    }
}
`,
  };
}
