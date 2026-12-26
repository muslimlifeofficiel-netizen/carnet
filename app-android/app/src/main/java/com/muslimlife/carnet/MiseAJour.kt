package com.muslimlife.carnet

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/* Mise à jour de l'app dans l'app (Sami, 09/12/2026 : « comme sur l'App Store, les mises à jour se font dans l'app »).
   À l'ouverture, l'app lit version.json publié avec l'APK sur GitHub. Si une version plus récente existe, elle propose
   « Mettre à jour », télécharge l'APK et ouvre l'installateur d'Android (un seul appui, données gardées).
   Android 12 et plus : MajFond s'en charge en arrière-plan (26/12/2026). Cette fenêtre reste pour les téléphones plus anciens. */
object MiseAJour {
    internal const val BASE = "https://github.com/muslimlifeofficiel-netizen/carnet/releases/download/carnet-android/"
    private var dejaVu = false
    private var enAttente: Pair<String, Int>? = null // si l'élève doit d'abord autoriser l'installation

    internal fun lire(url: String, versFichier: File? = null, progres: ((Int) -> Unit)? = null): String? {
        var u = URL(url); var c: HttpURLConnection
        var sauts = 0
        while (true) {
            c = u.openConnection() as HttpURLConnection
            c.connectTimeout = 15000; c.readTimeout = 30000; c.instanceFollowRedirects = false
            val code = c.responseCode
            if (code in 300..399 && sauts < 5) { u = URL(u, c.getHeaderField("Location")); c.disconnect(); sauts++; continue }
            if (code != 200) { c.disconnect(); return null }
            break
        }
        return c.inputStream.use { ins ->
            if (versFichier == null) ins.bufferedReader().readText()
            else {
                val total = c.contentLengthLong; var lu = 0L; val buf = ByteArray(64 * 1024)
                versFichier.outputStream().use { out -> while (true) { val n = ins.read(buf); if (n < 0) break; out.write(buf, 0, n); lu += n
                    if (total > 0) progres?.invoke((lu * 100 / total).toInt()) } }
                "ok"
            }
        }
    }

    private fun versionActuelle(a: Activity): Long {
        val p = a.packageManager.getPackageInfo(a.packageName, 0)
        return if (Build.VERSION.SDK_INT >= 28) p.longVersionCode else @Suppress("DEPRECATION") p.versionCode.toLong()
    }

    fun verifier(a: Activity) {
        if (dejaVu) return; dejaVu = true
        Thread {
            try {
                val j = JSONObject(lire(BASE + "version.json?t=" + System.currentTimeMillis()) ?: return@Thread)
                val code = j.optInt("code", 0); val nom = j.optString("nom", "")
                if (code <= versionActuelle(a)) return@Thread
                if (MajFond.possible(a, code)) { MajFond.telecharger(a, code); return@Thread } // en arrière-plan, sans rien demander
                a.runOnUiThread {
                    if (a.isFinishing) return@runOnUiThread
                    AlertDialog.Builder(a).setTitle("Mise à jour du Carnet")
                        .setMessage("La version $nom est prête.")
                        .setPositiveButton("Mettre à jour") { _, _ -> installer(a, nom, code) }
                        .setNegativeButton("Plus tard", null).show()
                }
            } catch (_: Exception) {}
        }.start()
    }

    // au retour des réglages « Installer des applis inconnues »
    fun reprendre(a: Activity) { val e = enAttente ?: return; enAttente = null
        if (Build.VERSION.SDK_INT < 26 || a.packageManager.canRequestPackageInstalls()) installer(a, e.first, e.second) }

    private fun installer(a: Activity, nom: String, code: Int) {
        if (Build.VERSION.SDK_INT >= 26 && !a.packageManager.canRequestPackageInstalls()) {
            enAttente = nom to code
            AlertDialog.Builder(a).setTitle("Autorisation")
                .setMessage("Android demande d'autoriser le Carnet à installer ses mises à jour. Active-la, puis reviens dans l'app.")
                .setPositiveButton("Ouvrir les réglages") { _, _ ->
                    try { a.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.packageName))) } catch (_: Exception) {} }
                .setNegativeButton("Plus tard") { _, _ -> enAttente = null }.show()
            return
        }
        val dlg = AlertDialog.Builder(a).setTitle("Mise à jour du Carnet").setMessage("Téléchargement… 0 %").setCancelable(false).show()
        Thread {
            val dossier = File(a.cacheDir, "maj").apply { mkdirs() }
            val f = File(dossier, "carnet.apk"); f.delete()
            val ok = try { lire(BASE + "carnet-ml.apk", f) { p -> a.runOnUiThread { dlg.setMessage("Téléchargement… $p %") } } != null } catch (_: Exception) { false }
            a.runOnUiThread {
                dlg.dismiss()
                if (!ok) { AlertDialog.Builder(a).setTitle("Mise à jour du Carnet").setMessage("Le téléchargement n'a pas abouti. Réessaie plus tard.").setPositiveButton("OK", null).show(); return@runOnUiThread }
                val uri = FileProvider.getUriForFile(a, a.packageName + ".fichiers", f)
                a.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
            }
        }.start()
    }
}
