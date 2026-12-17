# Chatকরি for Android

This Android app opens the deployed Chatকরি website in a WebView. It uses the same website, API, accounts, and database; an internet connection is required. Updates to the deployed website appear in the app without rebuilding the APK. Changes to this Android shell or its launcher icon require a new APK.

The app includes JavaScript and local storage support, Android back navigation, and a retry screen for connection failures. It does not provide native background push notifications, offline messaging, calls, or media uploads.

## Build

Install JDK 17, Android SDK Platform 35 and Build Tools 35.0.0, and Gradle 8.13. Set `JAVA_HOME` and `ANDROID_HOME`, then set the following environment variables for a signed release build:

- `CHATKORI_KEYSTORE`: the absolute path to the PKCS#12 keystore.
- `CHATKORI_KEYSTORE_PASSWORD`: its private password; the key alias is `chatkori` and uses the same password.

From this directory, run `gradle assembleRelease`. The signed APK is written to `app/build/outputs/apk/release/app-release.apk`. For local testing, `gradle assembleDebug` produces a separately signed debug APK. Builds with different signing keys cannot update each other in place.

Keep the release keystore and password private and back them up securely. You need the same signing key, with an increased `versionCode`, to distribute compatible updates. Never share or commit the keystore or password.

The site URL is configured in `app/src/main/java/com/chatkori/app/MainActivity.java`. Change both `SITE_URL` and `SITE_HOST` if the deployed frontend domain changes.
