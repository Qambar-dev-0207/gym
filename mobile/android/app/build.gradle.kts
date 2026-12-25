import java.util.Base64
import java.util.Properties

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

val pitch = (project.findProperty("dart-defines") as? String).orEmpty()
    .split(",").any { String(Base64.getDecoder().decode(it)) == "PITCH_DEMO=true" }
val pitchKeys = Properties()
val keysFile = rootProject.file("key.properties")
if (pitch && keysFile.isFile) keysFile.inputStream().use { pitchKeys.load(it) }

android {
    namespace = "in.gymlko.gymlko_app"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        applicationId = "in.gymlko.gymlko_app"
        if (pitch) applicationIdSuffix = ".demo"
        manifestPlaceholders["gymLabel"] = if (pitch) "Gym LKO Demo" else "GYM / LKO"
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    signingConfigs {
        if (pitch && pitchKeys.containsKey("pitchPassword")) {
            create("pitch") {
                storeFile = rootProject.file("pitch.jks")
                storePassword = pitchKeys.getProperty("pitchPassword")
                keyAlias = "pitch"
                keyPassword = storePassword
            }
        }
    }
    buildTypes {
        release {
            signingConfig = signingConfigs.findByName("pitch") ?: signingConfigs.getByName("debug")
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
