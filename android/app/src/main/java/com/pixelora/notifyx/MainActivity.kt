package com.pixelora.notifyx

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.*
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import org.json.JSONArray

class MainActivity : Activity() {
    private val auth by lazy { FirebaseAuth.getInstance() }
    private val prefs by lazy { getSharedPreferences(NotificationCaptureService.PREFS, MODE_PRIVATE) }
    private val bg = 0xFFF4F6FF.toInt()
    private val ink = 0xFF20254B.toInt()
    private val muted = 0xFF596384.toInt()
    private val accent = 0xFF5B49DB.toInt()
    private val blue = 0xFF267CEB.toInt()
    private val white = 0xFFFFFFFF.toInt()
    private lateinit var root: LinearLayout
    private var register = false
    private fun dp(n: Int) = (n * resources.displayMetrics.density).toInt()
    private fun shape(color: Int, radius: Int) = GradientDrawable().apply {
        setColor(color); cornerRadius = dp(radius).toFloat()
    }
    private fun txt(s: String, size: Float, color: Int = ink, bold: Boolean = false) = TextView(this).apply {
        text = s; textSize = size; setTextColor(color); gravity = Gravity.CENTER
        if (bold) typeface = Typeface.DEFAULT_BOLD
        setPadding(dp(4), dp(6), dp(4), dp(6))
    }
    private fun add(parent: LinearLayout, v: View, top: Int = 8) {
        val p = LinearLayout.LayoutParams(-1, -2); p.topMargin = dp(top); parent.addView(v, p)
    }
    private fun btn(s: String, primary: Boolean = true, click: () -> Unit) = Button(this).apply {
        text = s; isAllCaps = false; textSize = 16f
        setTextColor(if (primary) white else accent)
        background = if (primary) GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, intArrayOf(accent, blue)).apply { cornerRadius = dp(16).toFloat() } else shape(0xFFEAE8FF.toInt(), 16)
        minHeight = dp(52); setOnClickListener { click() }
    }
    private fun field(h: String, type: Int) = EditText(this).apply {
        hint = h; inputType = type; textSize = 16f; setTextColor(ink); setHintTextColor(muted)
        gravity = Gravity.RIGHT or Gravity.CENTER_VERTICAL; layoutDirection = View.LAYOUT_DIRECTION_RTL
        background = shape(0xFFF1F3FC.toInt(), 14); setPadding(dp(14), dp(12), dp(14), dp(12)); minHeight = dp(54)
        isSingleLine = true
    }
    private fun toast(s: String) = Toast.makeText(this, s, Toast.LENGTH_LONG).show()
    override fun onCreate(savedInstanceState: Bundle?) { super.onCreate(savedInstanceState); render() }
    override fun onResume() { super.onResume(); if (auth.currentUser != null) render() }
    private fun render() {
        val scroll = ScrollView(this).apply { setBackgroundColor(bg); isFillViewport = true }
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(20), dp(28), dp(20), dp(28)); layoutDirection = View.LAYOUT_DIRECTION_RTL
        }
        scroll.addView(root); setContentView(scroll)
        val brand = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER
            background = GradientDrawable(GradientDrawable.Orientation.TL_BR, intArrayOf(accent, blue)).apply { cornerRadius = dp(26).toFloat() }
            setPadding(dp(16), dp(20), dp(16), dp(20))
        }
        add(root, brand, 0)
        add(brand, txt("NOTIFYX", 32f, white, true), 0)
        add(brand, txt("مساعد الإشعارات | PIXELORA", 15f, white), 0)
        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; background = shape(white, 24)
            setPadding(dp(18), dp(18), dp(18), dp(20)); elevation = dp(2).toFloat()
        }
        add(root, card, 18)
        if (auth.currentUser == null) authForm(card) else dashboard(card)
    }
    private fun authForm(card: LinearLayout) {
        add(card, txt(if (register) "إنشاء حساب جديد" else "تسجيل الدخول", 23f, ink, true), 0)
        add(card, txt(if (register) "أنشئي حسابك للبدء" else "أهلًا بعودتك إلى NOTIFYX", 15f, muted), 0)
        val name = field("الاسم", 1)
        val email = field("البريد الإلكتروني", 33)
        val password = field("كلمة المرور", 129)
        if (register) add(card, name)
        add(card, email); add(card, password)
        val submit = btn(if (register) "إنشاء الحساب" else "دخول") {}
        add(card, submit, 16)
        submit.setOnClickListener {
            val e = email.text.toString().trim(); val p = password.text.toString(); val n = name.text.toString().trim()
            if (e.isBlank() || p.length < 6 || (register && n.length < 2)) { toast("راجعي البيانات، وكلمة المرور 6 أحرف على الأقل."); return@setOnClickListener }
            submit.isEnabled = false
            val creating = register
            val task = if (creating) auth.createUserWithEmailAndPassword(e, p) else auth.signInWithEmailAndPassword(e, p)
            task.addOnCompleteListener { result ->
                submit.isEnabled = true
                if (result.isSuccessful) {
                    if (creating) auth.currentUser?.let { u ->
                        u.updateProfile(com.google.firebase.auth.UserProfileChangeRequest.Builder().setDisplayName(n).build()
                        )
                        FirebaseFirestore.getInstance().collection("users").document(u.uid).set(mapOf("name" to n, "email" to e))
                    }
                    render()
                } else toast("تعذر الدخول أو إنشاء الحساب. راجعي البيانات والاتصال بالإنترنت.")
            }
        }
        add(card, btn(if (register) "عندك حساب؟ سجلي الدخول" else "ليس لديك حساب؟ إنشاء حساب", false) { register = !register; render() })
        add(card, txt("محتوى الإشعارات لا تتم مزامنته سحابيًا إلا عند تفعيل المزامنة بموافقتك.", 13f, muted), 12)
    }
    private fun dashboard(card: LinearLayout) {
        add(card, txt("لوحة الإشعارات", 23f, ink, true), 0)
        add(card, txt(auth.currentUser?.email ?: "", 14f, muted), 0)
        val sync = CheckBox(this).apply {
            text = "أوافق على رفع محتوى الإشعارات إلى حسابي السحابي"
            setTextColor(ink); isChecked = prefs.getBoolean(NotificationCaptureService.KEY_SYNC, false)
            setOnCheckedChangeListener { _, checked -> prefs.edit().putBoolean(NotificationCaptureService.KEY_SYNC, checked).apply() }
        }
        add(card, sync)
        add(card, txt("قد تحتوي الإشعارات على معلومات خاصة. لا تفعّلي المزامنة إلا إذا كنتِ موافقة.", 13f, muted))
        add(card, btn("إعداد صلاحية الإشعارات") { startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)) })
        val list = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        fun refresh() {
            list.removeAllViews()
            val data = try { JSONArray(prefs.getString(NotificationCaptureService.KEY_ITEMS, "[]")) } catch (_: Exception) { JSONArray() }
            add(list, txt("المحفوظ محليًا: ${data.length()}", 16f, ink, true))
            for (i in data.length() - 1 downTo 0) {
                val item = data.optJSONObject(i) ?: continue
                add(list, txt("${item.optString("app")}\n${item.optString("title")}\n${item.optString("text")}\n${item.optString("time")}", 14f).apply {
                    background = shape(0xFFF1F3FC.toInt(), 12); gravity = Gravity.RIGHT
                })
            }
        }
        add(card, btn("تحديث القائمة", false) { refresh() })
        add(card, btn("حذف السجل المحلي", false) {
            android.app.AlertDialog.Builder(this).setMessage("حذف الإشعارات المحفوظة على هذا الجهاز؟")
                .setNegativeButton("إلغاء", null).setPositiveButton("حذف") { _, _ -> prefs.edit().remove(NotificationCaptureService.KEY_ITEMS).apply(); refresh() }.show()
        })
        add(card, list); refresh()
        add(card, btn("تسجيل الخروج", false) { auth.signOut(); prefs.edit().putBoolean(NotificationCaptureService.KEY_SYNC, false).apply(); register = false; render() })
    }
}
