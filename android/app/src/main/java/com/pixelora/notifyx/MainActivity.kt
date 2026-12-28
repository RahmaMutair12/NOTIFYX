package com.pixelora.notifyx

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.view.ViewGroup
import android.widget.*
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import org.json.JSONArray

class MainActivity : Activity() {
    private val auth by lazy { FirebaseAuth.getInstance() }
    private val prefs by lazy { getSharedPreferences(NotificationCaptureService.PREFS, MODE_PRIVATE) }
    private lateinit var content: LinearLayout
    private lateinit var authPanel: LinearLayout
    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
    private fun label(s: String, size: Float = 15f) = TextView(this).apply {
        text = s; textSize = size; setTextColor(0xFFFFFFFF.toInt()); setPadding(0, dp(8), 0, dp(8))
    }
    private fun action(s: String, work: () -> Unit) = Button(this).apply { text = s; setOnClickListener { work() } }
    private fun toast(s: String) = Toast.makeText(this, s, Toast.LENGTH_LONG).show()

    override fun onCreate(savedInstanceState: Bundle?) { super.onCreate(savedInstanceState); render() }
    override fun onResume() { super.onResume(); if (::content.isInitialized && auth.currentUser != null) showNotifications() }

    private fun render() {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; setPadding(dp(20), dp(22), dp(20), dp(18))
            setBackgroundColor(0xFF071426.toInt())
        }
        root.addView(label("NOTIFYX", 30f).apply { gravity = Gravity.CENTER })
        root.addView(label("مساعد الإشعارات — Pixelora").apply { gravity = Gravity.CENTER; setTextColor(0xFF9DBCE8.toInt()) })
        authPanel = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val email = EditText(this).apply { hint = "البريد الإلكتروني"; inputType = 33 }
        val password = EditText(this).apply { hint = "كلمة المرور"; inputType = 129 }
        val name = EditText(this).apply { hint = "الاسم عند إنشاء حساب جديد" }
        val consent = CheckBox(this).apply {
            text = "أوافق على رفع محتوى الإشعارات إلى حسابي"
            setTextColor(0xFFFFFFFF.toInt())
            isChecked = prefs.getBoolean(NotificationCaptureService.KEY_SYNC, false)
            setOnCheckedChangeListener { _, checked -> prefs.edit().putBoolean(NotificationCaptureService.KEY_SYNC, checked).apply() }
        }
        authPanel.addView(email); authPanel.addView(password); authPanel.addView(name); authPanel.addView(consent)
        authPanel.addView(action("تسجيل الدخول") {
            val e = email.text.toString().trim(); val p = password.text.toString()
            if (e.isBlank() || p.length < 6) { toast("أدخلي البريد وكلمة مرور من 6 أحرف على الأقل."); return@action }
            auth.signInWithEmailAndPassword(e, p).addOnCompleteListener { task ->
                if (task.isSuccessful) showMainControls() else toast(task.exception?.localizedMessage ?: "تعذر تسجيل الدخول")
            }
        })
        authPanel.addView(action("إنشاء حساب جديد") {
            val e = email.text.toString().trim(); val p = password.text.toString(); val n = name.text.toString().trim()
            if (n.length < 2 || e.isBlank() || p.length < 6) { toast("أدخلي الاسم والبريد وكلمة مرور من 6 أحرف."); return@action }
            auth.createUserWithEmailAndPassword(e, p).addOnCompleteListener { task ->
                if (task.isSuccessful) {
                    val user = auth.currentUser
                    val profile = com.google.firebase.auth.UserProfileChangeRequest.Builder().setDisplayName(n).build()
                    user?.updateProfile(profile)
                    if (user != null) FirebaseFirestore.getInstance().collection("users").document(user.uid).set(mapOf("name" to n, "email" to e))
                    showMainControls()
                } else toast(task.exception?.localizedMessage ?: "تعذر إنشاء الحساب")
            }
        })
        root.addView(authPanel)
        val scroll = ScrollView(this)
        content = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        scroll.addView(content)
        root.addView(scroll, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        setContentView(root)
        if (auth.currentUser != null) showMainControls()
    }

    private fun showMainControls() {
        authPanel.removeAllViews()
        authPanel.addView(label("الحساب: ${auth.currentUser?.email ?: ""}"))
        val syncToggle = CheckBox(this).apply {
            text = "مزامنة محتوى الإشعارات مع Firebase (بموافقتك)"
            setTextColor(0xFFFFFFFF.toInt())
            isChecked = prefs.getBoolean(NotificationCaptureService.KEY_SYNC, false)
            setOnCheckedChangeListener { _, checked ->
                prefs.edit().putBoolean(NotificationCaptureService.KEY_SYNC, checked).apply()
                toast(if (checked) "تم تفعيل المزامنة." else "تم إيقاف المزامنة.")
            }
        }
        authPanel.addView(syncToggle)
        authPanel.addView(action("إعداد صلاحية الوصول للإشعارات") { startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)) })
        authPanel.addView(action("تسجيل الخروج") {
            auth.signOut(); prefs.edit().putBoolean(NotificationCaptureService.KEY_SYNC, false).apply(); render()
        })
        showNotifications()
    }

    private fun showNotifications() {
        if (!::content.isInitialized) return
        content.removeAllViews()
        val data = try { JSONArray(prefs.getString(NotificationCaptureService.KEY_ITEMS, "[]")) } catch (_: Exception) { JSONArray() }
        content.addView(label("الإشعارات المحفوظة محليًا: ${data.length()}"))
        content.addView(label(if (prefs.getBoolean(NotificationCaptureService.KEY_SYNC, false)) "المزامنة السحابية مفعّلة بموافقتك." else "المزامنة السحابية متوقفة."))
        content.addView(action("تحديث القائمة") { showNotifications() })
        content.addView(action("حذف السجل المحلي") { prefs.edit().remove(NotificationCaptureService.KEY_ITEMS).apply(); showNotifications() })
        for (i in data.length() - 1 downTo 0) {
            val item = data.optJSONObject(i) ?: continue
            content.addView(label("${item.optString("app")}\n${item.optString("title")}\n${item.optString("text")}\n${item.optString("time")}"))
        }
    }
}