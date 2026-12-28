package com.pixelora.notifyx

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.graphics.Color
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

class MainActivity : Activity() {
    private lateinit var status: TextView
    private lateinit var list: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(28, 42, 28, 28)
            setBackgroundColor(Color.rgb(5, 13, 30))
        }
        fun text(value: String, size: Float, color: Int) = TextView(this).apply {
            text = value; textSize = size; setTextColor(color); gravity = Gravity.CENTER
            setPadding(0, 10, 0, 12)
        }
        root.addView(text("NOTIFYX", 30f, Color.WHITE))
        root.addView(text("إشعاراتك في مكان ذكي واحد", 16f, Color.rgb(0, 217, 255)))
        status = text("", 15f, Color.WHITE)
        root.addView(status)
        root.addView(Button(this).apply {
            text = "تفعيل الوصول للإشعارات"
            setOnClickListener { startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)) }
        })
        root.addView(Button(this).apply { text = "تحديث الإشعارات"; setOnClickListener { refresh() } })
        root.addView(Button(this).apply {
            text = "حذف السجل المحلي"
            setOnClickListener {
                getSharedPreferences(NotificationCaptureService.PREFS, MODE_PRIVATE)
                    .edit().remove(NotificationCaptureService.KEY_ITEMS).apply()
                refresh()
            }
        })
        root.addView(text("الخصوصية: لا يرسل التطبيق بيانات إلى الإنترنت. تُحفظ الإشعارات على هذا الهاتف فقط. فعّلي الصلاحية بنفسك من إعدادات Android، ويمكنك حذف السجل في أي وقت.", 13f, Color.rgb(170, 190, 215)))
        list = text("", 13f, Color.WHITE)
        root.addView(list)
        setContentView(root)
        refresh()
    }

    override fun onResume() { super.onResume(); if (::status.isInitialized) refresh() }

    private fun refresh() {
        val prefs = getSharedPreferences(NotificationCaptureService.PREFS, MODE_PRIVATE)
        val enabled = Settings.Secure.getString(contentResolver, "enabled_notification_listeners")?.contains(packageName) == true
        status.text = if (enabled) "حالة الصلاحية: مفعّلة" else "حالة الصلاحية: غير مفعّلة"
        val raw = prefs.getString(NotificationCaptureService.KEY_ITEMS, "[]") ?: "[]"
        list.text = "آخر الإشعارات المحفوظة محليًا:\n\n" +
            NotificationCaptureService.readableItems(raw).ifBlank { "لا توجد إشعارات بعد." }
    }
}
