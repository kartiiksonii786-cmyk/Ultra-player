# ULTRA PLAYER — Native Android Studio Project

Complete Kotlin + Jetpack Compose + Material 3 project architecture.

## Automatic APK Build & GitHub Release (GitHub Actions)

This project includes `.github/workflows/build-android-apk.yml`. Once you push these files to GitHub:
1. Push to `main` or push a tag such as `v1.0.0`.
2. GitHub Actions compiles the Debug APK with JDK 17 + Gradle and automatically uploads `app-debug.apk` as a GitHub Release asset (no personal access token required).

## Build & Install Locally (Debug APK)

1. Open this folder in **Android Studio** (Ladybug or newer recommended).
2. Let Gradle sync using JDK 17+.
3. Connect an Android 10+ (API 29+) device or start an emulator.
4. Run from terminal:
   ```bash
   gradle assembleDebug
   adb install -r app/build/outputs/apk/debug/app-debug.apk
   ```

## Build Release APK

1. Generate a signing keystore:
   ```bash
   keytool -genkeypair -v -keystore ultra-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias ultraplayer
   ```
2. Configure `signingConfigs.release` in `app/build.gradle.kts` using environment variables (never commit keystore passwords).
3. Build signed release APK:
   ```bash
   gradle assembleRelease
   ```
