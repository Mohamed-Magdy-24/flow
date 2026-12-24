import java.util.Properties

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// Firebase (outside-app push) is optional at build time: the
// google-services plugin is applied only when google-services.json sits in
// this folder (android/app), downloaded from the Firebase console for
// applicationId com.flow.flow_mobile. Without it the app builds and runs
// as before and push reports "not configured"; with it, plus the backend's
// FCM service-account credentials, push is live. The service-account key
// itself never belongs in the app or the repository.
if (file("google-services.json").exists()) {
    apply(plugin = "com.google.gms.google-services")
}

dependencies {
    // Native Firebase Cloud Messaging only — no FlutterFire/pub packages.
    // Dart reaches it through the MethodChannel in MainActivity.
    implementation("com.google.firebase:firebase-messaging:26.0.3")
}

// Release signing comes from android/key.properties (written by CI from repository secrets, never committed).
val keyProps = Properties().apply {
    val f = rootProject.file("key.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "com.flow.flow_mobile"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "com.flow.flow_mobile"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        // Uses the version code from pubspec.yaml. When using split APKs, 1000 * ABI_VERSION
        // is added automatically by Flutter. (https://developer.android.com/studio/build/configure-apk-splits#configure-APK-versions)
        // You can force using the value of versionCode by specifying the `-P force-version-code-ignoring-abi=true`
        // flag during build.
        versionCode = flutter.versionCode
        versionName = flutter.versionName
        // Production is HTTPS only. Only the emulator screenshot build (never published) allows http to 10.0.2.2.
        manifestPlaceholders["networkSecurityConfig"] =
            if (System.getenv("FLOW_EMULATOR_BUILD") == "true") "@xml/network_security_config_emulator" else "@xml/network_security_config"
    }

    signingConfigs {
        if (keyProps.isNotEmpty()) {
            create("release") {
                storeFile = rootProject.file(keyProps.getProperty("storeFile"))
                storePassword = keyProps.getProperty("storePassword")
                keyAlias = keyProps.getProperty("keyAlias")
                keyPassword = keyProps.getProperty("keyPassword")
                // V3 signatures carry the proof of rotation, so a key made from now on can hand over
                // to a successor without every phone having to uninstall the app. V2 alone cannot:
                // Android can only accept a new key for an installed app if the old key signed a
                // rotation proof, and a build that was never V3-signed has none.
                enableV3Signing = true
            }
        }
    }

    buildTypes {
        release {
            // Real release key when key.properties exists. Without it (a local build) it falls back to the
            // debug key so `flutter run --release` still works; CI refuses to publish in that case.
            signingConfig = if (keyProps.isNotEmpty()) signingConfigs.getByName("release") else signingConfigs.getByName("debug")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}
