package com.pixelora.notifyx

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class NotificationCaptureService : NotificationListenerService() {
    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null || sbn.packageName == packageName) return
        val notification = sbn.notification ?: return
        if ((notification.flags and android.app.Notification.FLAG_ONGOING_EVENT) != 0) return
        val extras = notification.extras
        val title = extras.getCharSequence(android.app.Notification.EXTRA_TITLE)?.toString().orEmpty()
        val body = extras.getCharSequence(android.app.Notification.EXTRA_BIG_TEXT)?.toString()
            ?: extras.getCharSequence(android.app.Notification.EXTRA_TEXT)?.toString().orEmpty()
        if (title.isBlank() && body.isBlank()) return
        val prefs = getSharedPreferences(PREFS, MODE_PRIVATE)
        val time = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.getDefault()).format(Date(sbn.postTime))
        val appName = try {
            val appInfo = packageManager.getApplicationInfo(sbn.packageName, 0)
            packageManager.getApplicationLabel(appInfo).toString()
        } catch (_: Exception) { sbn.packageName }
        val record = JSONObject().apply {
            put("app", appName); put("title", title.take(180))
            put("text", body.take(1200)); put("time", time)
        }
        val items = try { JSONArray(prefs.getString(KEY_ITEMS, "[]")) } catch (_: Exception) { JSONArray() }
        items.put(record)
        val bounded = JSONArray()
        val start = (items.length() - MAX_ITEMS).coerceAtLeast(0)
        for (i in start until items.length()) bounded.put(items.getJSONObject(i))
        prefs.edit().putString(KEY_ITEMS, bounded.toString()).apply()

        val user = FirebaseAuth.getInstance().currentUser
        if (user != null && prefs.getBoolean(KEY_SYNC, false)) {
            val cloudRecord = hashMapOf(
                "app" to appName, "sender" to title.take(180),
                "message" to body.take(1200), "at" to sbn.postTime,
                "read" to false, "device" to true, "deviceTime" to time
            )
            FirebaseFirestore.getInstance().collection("users").document(user.uid)
                .collection("notifications").add(cloudRecord)
        }
    }

    companion object {
        const val PREFS = "notifyx_local_notifications"
        const val KEY_ITEMS = "items"
        const val KEY_SYNC = "sync_enabled"
        private const val MAX_ITEMS = 100
    }
}