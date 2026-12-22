plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val appEnv: String = (project.findProperty("appEnv") as String?) ?: "prod"
require(appEnv == "prod" || appEnv == "dev") { "appEnv must be prod or dev" }
val appUrl: String = (project.findProperty("appUrl") as String?)
    ?: if (appEnv == "dev") "https://ganim-app-dev.web.app" else "https://ganim-app.web.app"
// release signing comes from the environment only (never from the repo)
val keystorePath: String? = System.getenv("GANIM_KEYSTORE")
val keystorePassword: String? = System.getenv("GANIM_KEYSTORE_PASSWORD")

android {
    namespace = "il.ganim.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "il.ganim.app"
        minSdk = 26
        targetSdk = 35
        versionCode = 5
        versionName = "1.1.3"

        buildConfigField("String", "APP_URL", "\"$appUrl\"")
        if (appEnv == "dev") {
            applicationIdSuffix = ".dev"
            versionNameSuffix = "-dev"
            resValue("string", "app_name", "טיולים במעון DEV")
        }
    }

    signingConfigs {
        if (keystorePath != null && keystorePassword != null) {
            create("release") {
                storeFile = file(keystorePath)
                storePassword = keystorePassword
                keyAlias = System.getenv("GANIM_KEY_ALIAS") ?: "ganim"
                keyPassword = System.getenv("GANIM_KEY_PASSWORD") ?: keystorePassword
            }
        }
    }

    buildTypes {
        debug {
            isMinifyEnabled = false
        }
        release {
            signingConfig = signingConfigs.findByName("release")
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303")
}

// Icon PNGs are generated from assets/icon-pngs.json (text source) before builds.
val generateIcons = tasks.register<Exec>("generateIcons") {
    workingDir = rootProject.projectDir.parentFile
    commandLine("node", "scripts/generate-icons.js")
}
tasks.matching { it.name == "preBuild" }.configureEach { dependsOn(generateIcons) }
