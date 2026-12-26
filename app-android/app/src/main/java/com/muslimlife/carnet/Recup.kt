package com.muslimlife.carnet

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build

/*
 * Fin de la récup entre deux séries (26/12/2026, demande d'un élève transmise par Sami) : notification, son et vibration,
 * même écran éteint ou app en arrière-plan. App à l'écran : rien ici, la page sonne et vibre elle-même.
 */
object Recup {
    private const val CANAL = "recup"
    private const val ID = 3
    @Volatile var appVisible = false
    @Volatile var finPrevue = 0L

    private fun intention(c: Context, exercice: String) = PendingIntent.getBroadcast(c, ID,
        Intent(c, RecupRecepteur::class.java).putExtra("exercice", exercice), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    fun programmer(c: Context, fin: Long, exercice: String) {
        effacer(c)
        if (fin <= System.currentTimeMillis()) return
        finPrevue = fin
        val am = c.getSystemService(AlarmManager::class.java) ?: return
        val pi = intention(c, exercice)
        try {
            if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fin, pi)
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fin, pi)
        } catch (_: SecurityException) { am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fin, pi) }
    }

    fun annuler(c: Context) { finPrevue = 0L; c.getSystemService(AlarmManager::class.java)?.cancel(intention(c, "")) }
    fun effacer(c: Context) { c.getSystemService(NotificationManager::class.java)?.cancel(ID) }

    fun notifier(c: Context, exercice: String) {
        val nm = c.getSystemService(NotificationManager::class.java) ?: return
        nm.createNotificationChannel(NotificationChannel(CANAL, "Fin de la récup", NotificationManager.IMPORTANCE_HIGH).apply {
            enableVibration(true); vibrationPattern = longArrayOf(0, 300, 150, 300) })
        val ouvrir = PendingIntent.getActivity(c, ID, Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val n = Notification.Builder(c, CANAL).setSmallIcon(R.drawable.ic_notif).setColor(0xFFE3B544.toInt())
            .setContentTitle("Récup terminée").setContentText(if (exercice.isBlank()) "Série suivante" else "Série suivante : $exercice")
            .setCategory(Notification.CATEGORY_ALARM).setContentIntent(ouvrir).setAutoCancel(true).setTimeoutAfter(120000).build()
        try { nm.notify(ID, n) } catch (_: SecurityException) {} // notifications refusées par l'élève
    }
}

class RecupRecepteur : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) { if (!Recup.appVisible) Recup.notifier(c, i.getStringExtra("exercice") ?: "") }
}
