package com.pixelora.notifyx

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import org.json.JSONArray

class MainActivity : Activity() {
    private lateinit var content: LinearLayout

    private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        render()
    }

    override fun onResume() {
        super.onResume()
        if (::content.isInitialized) showNotifications()
    }

    private fun render() {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(28), dp(20), dp(20))
            setBackgroundColor(0xFF071426.toInt())
        }
        val title = TextView(this).apply {
            text = "NOTIFYX"
            textSize = 30f
            gravity = Gravity.CENTER
            setTextColor(0xFFFFFFFF.toInt())
            setPadding(0, dp(8), 0, dp(4))
        }
        val subtitle = TextView(this).apply {
            text = "مساعد الإشعارات — Pixelora"
            textSize = 16f
            gravity = Gravity.CENTER
            setTextColor(0xFF9DBCE8.toInt())
            setPadding(0, 0, 0, dp(20))
        }
        val permission = Button(this).apply {
            text = "إعداد صلاحية الوصول للإشعارات"
            setOnClickListener {
                startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
            }
        }
        val refresh = Button(this).apply {
            text = "تحديث قائمة الإشعارات"
            setOnClickListener { showNotifications() }
        }
        val clear = Button(this).apply {
            text = "حذف السجل المحفوظ على هذا الهاتف"
            setOnClickListener {
                getSharedPreferences(NotificationCaptureService.PREFS, MODE_PRIVATE)
                    .edit().remove(NotificationCaptureService.KEY_ITEMS).apply()
                showNotifications()
            }
        }
        content = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        root.addView(title)
        root.addView(subtitle)
        root.addView(permission)
        root.addView(refresh)
        root.addView(clear)
        val scroll = ScrollView(this)
        scroll.addView(content)
        root.addView(scroll, LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f
        ))
        setContentView(root)
        showNotifications()
    }

    private fun showNotifications() {
        if (!::content.isInitialized) return
        content.removeAllViews()
        val prefs = getSharedPreferences(NotificationCaptureService.PREFS, MODE_PRIVATE)
        val data = try {
            JSONArray(prefs.getString(NotificationCaptureService.KEY_ITEMS, "[]"))
        } catch (_: Exception) { JSONArray() }

        val info = TextView(this).apply {
            text = "الإشعارات المحفوظة محليًا: ${data.length()}\nلا يتم إرسال محتوى الإشعارات إلى الإنترنت في هذا الإصدار."
            textSize = 14f
            setTextColor(0xFFB8CBE5.toInt())
            setPadding(0, dp(18), 0, dp(14))
        }
        content.addView(info)
        for (i in data.length() - 1 downTo 0) {
            val item = data.optJSONObject(i) ?: continue
            val card = TextView(this).apply {
                text = "${item.optString("app")}\n${item.optString("title")}\n${item.optString("text")}\n${item.optString("time")}"
                textSize = 15f
                setTextColor(0xFFFFFFFF.toInt())
                setBackgroundColor(0xFF122B4B.toInt())
                setPadding(dp(14), dp(12), dp(14), dp(12))
            }
            val params = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            )
            params.bottomMargin = dp(10)
            content.addView(card, params)
        }
    }
}
