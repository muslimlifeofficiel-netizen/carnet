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
        versionCode = 6
        versionName = "0.6"
    }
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
