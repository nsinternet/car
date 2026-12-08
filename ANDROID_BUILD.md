# Ultimate Street Racer — Installation & Android Build Guide

## 1. Web Installation & Local Development
```bash
npm install
npm run dev
```
Open `http://localhost:3000` in your browser.

For production web build:
```bash
npm run build
```

---

## 2. Mobile App Modes (PWA + Native Android)
- **Installable Mobile Web App (PWA):** Open the app on Android Chrome or iOS Safari and tap **Install App** / **Add to Home** to install it full-screen onto your phone home screen with offline caching.
- **Native Android Project (Capacitor 6):** The `android/` Gradle project is already scaffolded and synced with:
  - **App Name:** `Ultimate Street Racer`
  - **App ID:** `com.ultimatestreetracer.game`
  - **Generated Launcher Icons:** `android/app/src/main/res/mipmap-*`
  - **Generated Splash Screens:** `android/app/src/main/res/drawable*/splash.png`
  - **Hardware Acceleration & Permissions:** Configured in `android/app/src/main/AndroidManifest.xml`

### Sync After Code Changes
```bash
npm run android:sync
```

---

## 3. App Icon & Splash Screen
Adaptive launcher icons (`mipmap-mdpi` through `mipmap-xxxhdpi`) and portrait/landscape splash screens are pre-generated in `android/app/src/main/res/`.
Web/PWA icons (`pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png`) live in `public/`.

---

## 4. Android Permissions & Hardware Acceleration
Ensure `android/app/src/main/AndroidManifest.xml` includes:
- `android.permission.INTERNET` (required for Firebase Auth & Firestore Leaderboards)
- `android.permission.ACCESS_NETWORK_STATE` (network status detection)
- `android.permission.WAKE_LOCK` (prevents screen dimming mid-race)
- `android:hardwareAccelerated="true"` on `<application>` and `<activity>` for full WebGL 2.0 60 FPS performance.
- `android:screenOrientation="sensorLandscape"` (optional if locking landscape racing orientation).

---

## 5. Building an Android APK (Testing & Sideloading)
1. Open the Android project in Android Studio or run Gradle from `android/`:
   ```bash
   cd android
   ./gradlew assembleDebug
   ```
   Debug APK output: `android/app/build/outputs/apk/debug/app-debug.apk`
2. For a release APK:
   ```bash
   cd android
   ./gradlew assembleRelease
   ```
   Sign the release APK with your keystore (`jarsigner` or Android Studio **Build > Generate Signed Bundle / APK**).

---

## 6. Building an Android App Bundle (AAB for Google Play Store)
1. Update `versionCode` and `versionName` in `android/app/build.gradle`.
2. Generate your upload keystore (one-time):
   ```bash
   keytool -genkey -v -keystore release-key.keystore -alias usr_release -keyalg RSA -keysize 2048 -validity 10000
   ```
3. Build the signed `.aab` bundle:
   ```bash
   cd android
   ./gradlew bundleRelease
   ```
   Release AAB output: `android/app/build/outputs/bundle/release/app-release.aab`
4. Upload `app-release.aab` to the Google Play Console.
