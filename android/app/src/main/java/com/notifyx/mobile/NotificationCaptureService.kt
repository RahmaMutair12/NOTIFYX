package com.pixelora.notifyx

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject

class NotificationCaptureService : NotificationListenerService() {
    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null || sbn.packageName == packageName) return
        val extras = sbn.notification.extras
        val title = extras.getCharSequence("android.title")?.toString()?.take(160).orEmpty()
        val body = extras.getCharSequence("android.text")?.toString()?.take(500).orEmpty()
        if (title.isBlank() && body.isBlank()) return
        val prefs = getSharedPreferences(PREFS, MODE_PRIVATE)
        val old = runCatching { JSONArray(prefs.getString(KEY_ITEMS, "[]")) }.getOrDefault(JSONArray())
        val next = JSONArray().put(JSONObject().put("app", sbn.packageName).put("title", title).put("text", body).put("time", sbn.postTime))
        for (i in 0 until minOf(old.length(), 49)) next.put(old.getJSONObject(i))
        prefs.edit().putString(KEY_ITEMS, next.toString()).apply()
    }

    companion object {
        const val PREFS = "notifyx_local_notifications"
        const val KEY_ITEMS = "items"
        fun readableItems(raw: String): String = runCatching {
            val array = JSONArray(raw)
            (0 until array.length()).joinToString("\n\n") { i ->
                val item = array.getJSONObject(i)
                "التطبيق: ${item.optString("app")}\n${item.optString("title")}\n${item.optString("text")}"
            }
        }.getOrDefault("")
    }
}
