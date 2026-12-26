package com.muslimlife.carnet

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import org.json.JSONArray

/*
 * Chrono des séances par intervalles (26/12/2026, Sami) : fractionné, EMOM, Tabata… sonnent à chaque changement, écran éteint ou app en arrière-plan.
 * La page envoie la suite des changements [{t, titre, texte}] ; une seule alarme est posée à la fois, chacune pose la suivante.
 * Réveil « setAlarmClock » : le seul que le mode veille d'Android ne retarde pas, même avec un changement toutes les 10 secondes.
 */
object Chrono {
    private const val CANAL = "chrono"
    private const val ID = 4
    private fun prefs(c: Context) = c.getSharedPreferences("chrono", Context.MODE_PRIVATE)
    private fun intention(c: Context) = PendingIntent.getBroadcast(c, ID, Intent(c, ChronoRecepteur::class.java),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    private fun ouvrir(c: Context) = PendingIntent.getActivity(c, ID, Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    fun plan(c: Context, json: String) {
        effacer(c)
        prefs(c).edit().putString("plan", json).commit()
        poser(c)
    }

    fun arreter(c: Context) {
        prefs(c).edit().remove("plan").commit()
        c.getSystemService(AlarmManager::class.java)?.cancel(intention(c))
        effacer(c)
    }

    fun effacer(c: Context) { c.getSystemService(NotificationManager::class.java)?.cancel(ID) }

    private fun lire(c: Context) = try { JSONArray(prefs(c).getString("plan", "[]")) } catch (_: Exception) { JSONArray() }

    /** Pose l'alarme du prochain changement à venir. */
    private fun poser(c: Context) {
        val am = c.getSystemService(AlarmManager::class.java) ?: return
        val pi = intention(c)
        val p = lire(c)
        val now = System.currentTimeMillis()
        val t = (0 until p.length()).map { p.getJSONObject(it).getLong("t") }.firstOrNull { it > now }
        if (t == null) { am.cancel(pi); return }
        try { am.setAlarmClock(AlarmManager.AlarmClockInfo(t, ouvrir(c)), pi) }
        catch (_: SecurityException) { am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi) }
    }

    fun sonner(c: Context) {
        val p = lire(c)
        val now = System.currentTimeMillis()
        val e = (0 until p.length()).map { p.getJSONObject(it) }.lastOrNull { it.getLong("t") <= now + 300 }
        poser(c)
        if (e == null || Recup.appVisible || now - e.getLong("t") > 8000) return // app à l'écran : la page sonne elle-même
        val nm = c.getSystemService(NotificationManager::class.java) ?: return
        nm.createNotificationChannel(NotificationChannel(CANAL, "Chrono de séance", NotificationManager.IMPORTANCE_HIGH).apply {
            enableVibration(true); vibrationPattern = longArrayOf(0, 350) })
        val n = Notification.Builder(c, CANAL).setSmallIcon(R.drawable.ic_notif).setColor(0xFFE3B544.toInt())
            .setContentTitle(e.optString("titre")).setContentText(e.optString("texte"))
            .setCategory(Notification.CATEGORY_ALARM).setContentIntent(ouvrir(c)).setAutoCancel(true).setTimeoutAfter(120000).build()
        try { nm.cancel(ID); nm.notify(ID, n) } catch (_: SecurityException) {} // notifications refusées par l'élève
    }
}

class ChronoRecepteur : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) { Chrono.sonner(c) }
}
