plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val gameId = (project.findProperty("appId") as String?) ?: "com.otto.games.gdemo"
val gameName = (project.findProperty("appName") as String?) ?: "Игра"

android {
    namespace = "com.otto.game"
    compileSdk = 36

    defaultConfig {
        applicationId = gameId
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
        resValue("string", "app_name", gameName)
    }

    // Фиксированный ключ: новая версия игры ставится поверх старой.
    signingConfigs {
        getByName("debug") {
            storeFile = file("debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }

    buildTypes {
        debug {
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}
