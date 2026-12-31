plugins { id("com.android.application") }

android {
    namespace = "se.yagtouch"
    compileSdk = 36
    defaultConfig {
        applicationId = "se.yagtouch"
        minSdk = 26
        targetSdk = 36
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "0.1.$versionCode"
    }
    // Samma nyckel i varje bygge, så att nya versioner kan installeras ovanpå och layouterna finns kvar.
    signingConfigs {
        getByName("debug") {
            storeFile = file("debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

val copyControls = tasks.register<Copy>("copyControls") {
    from("../../controls/dist/yag-touch.user.js")
    into("src/main/assets")
}
tasks.named("preBuild") { dependsOn(copyControls) }

dependencies {
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.core:core-ktx:1.16.0")
    implementation("androidx.webkit:webkit:1.14.0")
}
