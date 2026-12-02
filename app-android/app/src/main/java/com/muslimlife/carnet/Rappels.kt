package com.muslimlife.carnet

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import java.time.temporal.TemporalAdjusters

/*
 * Rappels du Carnet (Sami, 02/12/2026), dans l'app Android seulement : aucun serveur, rien ne passe par Google.
 *  - chaque jour à 21 h : pointer sa journée (pas de rappel si la journée est déjà pointée) ;
 *  - chaque vendredi à 18 h : remplir son bilan (pas de rappel si le bilan est déjà fait).
 * La page dit à l'app ce qui est fait (CarnetNatif.pointe / bilanFait) ; l'app garde la date dans ses préférences.
 */
object Rappels {
    private const val CANAL = "rappels"
    private const val PREFS = "carnet_rappels"
    const val POINT = "point"
    const val BILAN = "bilan"

    fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    fun marque(c: Context, cle: String, date: String) { prefs(c).edit().putString(cle, date).apply() }

    fun programmer(c: Context) {
        val maintenant = LocalDateTime.now()
        var point = LocalDate.now().atTime(21, 0)
        if (!point.isAfter(maintenant)) point = point.plusDays(1)
        var bilan = LocalDate.now().with(TemporalAdjusters.nextOrSame(DayOfWeek.FRIDAY)).atTime(18, 0)
        if (!bilan.isAfter(maintenant)) bilan = bilan.plusWeeks(1)
        alarme(c, POINT, 1, point)
        alarme(c, BILAN, 2, bilan)
    }

    private fun alarme(c: Context, type: String, code: Int, quand: LocalDateTime) {
        val am = c.getSystemService(AlarmManager::class.java) ?: return
        val pi = PendingIntent.getBroadcast(c, code, Intent(c, RappelRecepteur::class.java).putExtra("type", type),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val ms = quand.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ms, pi) // à quelques minutes près, sans autorisation d'alarme exacte
    }

    fun notifier(c: Context, type: String) {
        val nm = c.getSystemService(NotificationManager::class.java) ?: return
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(NotificationChannel(CANAL, "Rappels", NotificationManager.IMPORTANCE_DEFAULT))
        val (titre, texte, id) = if (type == BILAN) Triple("Bilan du vendredi", "Remplis ton bilan de la semaine.", 2)
                                 else Triple("Ta journée", "Pointe ta journée avant minuit.", 1)
        val ouvrir = PendingIntent.getActivity(c, id, Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val n = (if (Build.VERSION.SDK_INT >= 26) android.app.Notification.Builder(c, CANAL) else @Suppress("DEPRECATION") android.app.Notification.Builder(c))
            .setSmallIcon(R.drawable.ic_rappel).setContentTitle(titre).setContentText(texte)
            .setContentIntent(ouvrir).setAutoCancel(true).build()
        try { nm.notify(id, n) } catch (_: SecurityException) {} // notifications refusées par l'élève
    }
}

class RappelRecepteur : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val auj = LocalDate.now().toString()
        when (i.action) {
            Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED -> {}
            else -> {
                val type = i.getStringExtra("type") ?: Rappels.POINT
                val fait = Rappels.prefs(c).getString(if (type == Rappels.BILAN) "bilan" else "pointe", null) == auj
                if (!fait) Rappels.notifier(c, type)
            }
        }
        Rappels.programmer(c) // le suivant
    }
}
