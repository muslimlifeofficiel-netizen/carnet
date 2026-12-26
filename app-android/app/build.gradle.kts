plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}
android {
    namespace = "com.muslimlife.carnet"
    compileSdk = 36
    defaultConfig {
        applicationId = "com.muslimlife.carnet"
        minSdk = 26
        targetSdk = 36
        versionCode = 10
        versionName = "1.0" // même version que le Carnet (Sami, 26/12) ; seul versionCode augmente, il ne se voit pas
    }
    // Clé de signature fixe (09/12/2026) : chaque nouvelle APK s'installe par-dessus l'ancienne, sans désinstaller.
    // La clé vit dans les secrets GitHub (CARNET_CLE_*), jamais dans le dépôt. Sans elle : clé de débogage, comme avant.
    val fichierCle = System.getenv("CARNET_CLE_FICHIER")
    signingConfigs {
        if (fichierCle != null && file(fichierCle).exists()) create("ml") {
            storeFile = file(fichierCle)
            storePassword = System.getenv("CARNET_CLE_MDP")
            keyAlias = System.getenv("CARNET_CLE_ALIAS")
            keyPassword = System.getenv("CARNET_CLE_MDP")
        }
    }
    buildTypes { getByName("debug") { signingConfigs.findByName("ml")?.let { signingConfig = it } } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
}
dependencies {
    implementation("androidx.health.connect:connect-client:1.1.0")
    implementation("com.google.android.gms:play-services-code-scanner:16.1.0") // scanner de code-barres de Google, sans permission caméra (compteur de calories)
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.core:core:1.13.1") // FileProvider (photo prise par l'appareil)
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
}
