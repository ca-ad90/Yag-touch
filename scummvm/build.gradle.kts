plugins { id("com.android.application") version "9.5.2" }

// Kör hamta-scummvm.sh först. Den fyller upstream/.
android {
    namespace = "org.scummvm.scummvm"
    compileSdk { version = release(37) }
    defaultConfig {
        applicationId = "se.yagtouch.scummvm"
        minSdk = 26
        targetSdk = 36
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "2026.4.1-touch.$versionCode"
        manifestPlaceholders["nameSuffix"] = ""
    }
    signingConfigs {
        getByName("debug") {
            storeFile = file("../android/app/debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    sourceSets {
        getByName("main") {
            manifest.srcFile("upstream/dists/android/AndroidManifest.xml")
            java.srcDir("upstream/backends/platform/android")
            res.srcDir("upstream/dists/android/res")
            assets.srcDir("upstream/apk/assets")
            assets.srcDir("build/controls")
            jniLibs.srcDir("upstream/apk/lib")
        }
    }
    // Den färdiga motorn är redan rensad på felsökningsinformation.
    packaging { jniLibs { keepDebugSymbols += "**/*.so" } }
    lint { abortOnError = false }
}

val copyControls = tasks.register<Copy>("copyControls") {
    from("../controls/dist/scummvm-touch.js")
    into("build/controls")
}
tasks.named("preBuild") { dependsOn(copyControls) }

dependencies {
    implementation("androidx.annotation:annotation:1.10.0")
}
