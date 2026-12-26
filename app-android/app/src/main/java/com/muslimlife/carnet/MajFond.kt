package com.muslimlife.carnet

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Build
import java.io.File

/*
 * Mise à jour de l'app en arrière-plan (Sami, 26/12/2026 : l'élève n'a rien à accepter).
 * L'APK se télécharge en silence, puis s'installe quand l'app est quittée depuis 5 minutes, jamais pendant une récup.
 * Android 12 et plus, une fois que l'élève a autorisé le Carnet à installer ses mises à jour.
 * Si Android refuse, la fenêtre de MiseAJour revient pour cette version.
 */
object MajFond {
    private const val DELAI = 5 * 60 * 1000L
    private const val INSTALLER = "installer"
    private const val RESULTAT = "resultat"
    fun prefs(c: Context) = c.getSharedPreferences("carnet_maj", Context.MODE_PRIVATE)
    private fun fichier(c: Context) = File(File(c.filesDir, "maj").apply { mkdirs() }, "carnet.apk")

    fun possible(c: Context, code: Int) = Build.VERSION.SDK_INT >= 31 && c.packageManager.canRequestPackageInstalls() && prefs(c).getInt("refus", 0) != code

    fun telecharger(c: Context, code: Int) { // appelée hors du fil principal
        if (prefs(c).getInt("pret", 0) == code && fichier(c).exists()) return
        prefs(c).edit().remove("pret").apply()
        val tmp = File(c.cacheDir, "carnet-maj.tmp")
        if (MiseAJour.lire(MiseAJour.BASE + "carnet-ml.apk", tmp) == null) return
        val p = c.packageManager.getPackageArchiveInfo(tmp.path, 0) // fichier entier, et bien le Carnet dans la bonne version
        if (p == null || p.packageName != c.packageName || p.longVersionCode != code.toLong()) { tmp.delete(); return }
        tmp.copyTo(fichier(c), true); tmp.delete()
        prefs(c).edit().putInt("pret", code).commit()
        if (!Recup.appVisible) prevoir(c)
    }

    private fun intention(c: Context) = PendingIntent.getBroadcast(c, 4, Intent(c, MajRecepteur::class.java).setAction(INSTALLER),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    fun attendre(c: Context) { c.getSystemService(AlarmManager::class.java)?.cancel(intention(c)) }
    fun prevoir(c: Context) {
        if (prefs(c).getInt("pret", 0) == 0) return
        c.getSystemService(AlarmManager::class.java)?.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + DELAI, intention(c))
    }

    fun recu(c: Context, i: Intent) {
        if (Build.VERSION.SDK_INT < 31) return
        if (i.action == INSTALLER) installer(c)
        else if (i.action == RESULTAT) {
            val s = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
            if (s != PackageInstaller.STATUS_SUCCESS) { // refusé, ou Android veut une confirmation
                val e = prefs(c); e.edit().putInt("refus", e.getInt("pret", 0)).remove("pret").commit(); fichier(c).delete()
                try { c.packageManager.packageInstaller.abandonSession(i.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, -1)) } catch (_: Exception) {}
            }
        }
    }

    private fun installer(c: Context) {
        if (Build.VERSION.SDK_INT < 31 || Recup.appVisible) return
        if (Recup.finPrevue > System.currentTimeMillis()) { prevoir(c); return }
        val code = prefs(c).getInt("pret", 0); val f = fichier(c)
        if (code == 0 || !f.exists()) return
        if (c.packageManager.getPackageInfo(c.packageName, 0).longVersionCode >= code) { f.delete(); prefs(c).edit().remove("pret").commit(); return }
        try {
            val pi = c.packageManager.packageInstaller
            val par = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
            par.setAppPackageName(c.packageName)
            par.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
            pi.openSession(pi.createSession(par)).use { s ->
                s.openWrite("carnet", 0, f.length()).use { out -> f.inputStream().use { it.copyTo(out) }; s.fsync(out) }
                val retour = PendingIntent.getBroadcast(c, 5, Intent(c, MajRecepteur::class.java).setAction(RESULTAT),
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE)
                s.commit(retour.intentSender)
            }
        } catch (_: Exception) { prefs(c).edit().putInt("refus", code).remove("pret").commit() }
    }
}

class MajRecepteur : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val fini = goAsync()
        Thread { try { MajFond.recu(c.applicationContext, i) } finally { fini.finish() } }.start()
    }
}
