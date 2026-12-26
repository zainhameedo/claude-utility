package dev.roguehome

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.inputmethod.EditorInfo
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

class SettingsActivity : Activity() {
    private lateinit var store: Store
    private lateinit var access: LinearLayout
    private lateinit var fields: List<Pair<EditText, EditText>>
    private var u = 1f

    override fun onCreate(saved: Bundle?) {
        super.onCreate(saved)
        Type.load(this); store = Store(this); u = unit()
        val m = px(28)
        val page = column().apply { setPadding(m, m, m, m) }

        page.addView(row(heading("Places"), pill("Done") { finish() }))
        page.addView(note("An address or a business name with its city. These stay on this device."))
        fields = store.places.map { p ->
            val name = field(p.name, "Name", 1000 + p.id); val address = field(p.address, "Address", 2000 + p.id)
            page.addView(LinearLayout(this).apply {
                addView(name, LinearLayout.LayoutParams(0, -2, 1f))
                addView(address, LinearLayout.LayoutParams(0, -2, 3f).apply { marginStart = px(16) })
            }, spaced(14))
            name to address
        }

        page.addView(heading("Navigate with"), spaced(40))
        val choice = pill("") {}
        fun label() { choice.text = if (store.useWaze) "Waze (tap for Google Maps)" else "Google Maps (tap for Waze)" }
        label(); choice.setOnClickListener { store.useWaze = !store.useWaze; label() }
        page.addView(choice, LinearLayout.LayoutParams(-2, -2).apply { topMargin = px(14) })

        page.addView(heading("Access"), spaced(40))
        access = column(); page.addView(access)

        setContentView(ScrollView(this).apply { setBackgroundColor(Palette.night.bg); fitsSystemWindows = true; addView(page) })
    }

    override fun onResume() { super.onResume(); showAccess() }

    override fun onPause() {
        store.places = fields.mapIndexed { i, (n, a) ->
            Place(i, n.text.toString().trim().ifEmpty { Store.DEFAULT_NAMES[i] }, a.text.toString().trim())
        }
        super.onPause()
    }

    private fun showAccess() {
        access.removeAllViews()
        permission("Location", "Locks distracting screens while you drive, and dims at sunset", has(Manifest.permission.ACCESS_FINE_LOCATION)) {
            ask(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
        }
        permission("Calendar", "Offers directions to your next event", has(Manifest.permission.READ_CALENDAR)) { ask(Manifest.permission.READ_CALENDAR) }
        permission("What's playing", "Shows the song. Android files this under notification access", MediaHub(this) {}.allowed) {
            start(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
        }
        permission("Home screen", "Opens Rogue Home whenever the device starts", isDefaultHome()) { start(Settings.ACTION_HOME_SETTINGS) }
    }

    private fun ask(vararg names: String) = requestPermissions(names, 1)

    override fun onRequestPermissionsResult(code: Int, names: Array<out String>, results: IntArray) {
        showAccess()
        // After a second refusal Android stops asking, so send them to the page that can still change it.
        if (names.isNotEmpty() && !has(names[0]) && !shouldShowRequestPermissionRationale(names[0]))
            tryStart(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))
    }

    private fun isDefaultHome() = packageManager.resolveActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME),
        android.content.pm.PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName == packageName

    private fun start(action: String) { if (!tryStart(Intent(action))) say("This device hides that setting. See the README.") }

    private fun permission(title: String, why: String, on: Boolean, onClick: () -> Unit) {
        val words = column().apply { addView(line(title, 32, Palette.night.ink)); addView(line(why, 26, Palette.night.soft)) }
        access.addView(row(words, if (on) line("On", 30, Palette.night.soft) else pill("Allow", onClick)), spaced(20))
    }

    private fun px(n: Int) = (n * u).toInt()
    private fun column() = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
    private fun spaced(top: Int) = LinearLayout.LayoutParams(-1, -2).apply { topMargin = px(top) }
    private fun line(s: String, size: Int, color: Int) = TextView(this).apply { text = s; typeface = Type.medium; setTextColor(color); setTextSize(0, size * u) }
    private fun note(s: String) = line(s, 28, Palette.night.soft)
    private fun heading(s: String) = line(s, 46, Palette.night.ink).apply { typeface = Type.heavy }
    private fun row(left: View, right: View) = LinearLayout(this).apply {
        gravity = Gravity.CENTER_VERTICAL
        addView(left, LinearLayout.LayoutParams(0, -2, 1f)); addView(right)
    }

    private fun field(value: String, hintText: String, viewId: Int) = EditText(this).apply {
        id = viewId // lets Android restore half-typed text
        setText(value); hint = hintText; contentDescription = hintText; typeface = Type.medium; setTextSize(0, 32 * u)
        setTextColor(Palette.night.ink); setHintTextColor(Palette.night.soft); isSingleLine = true
        inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_WORDS
        imeOptions = EditorInfo.IME_FLAG_NO_EXTRACT_UI or EditorInfo.IME_ACTION_NEXT
        setPadding(px(24), px(20), px(24), px(20))
        background = GradientDrawable().apply { setColor(Palette.night.panel); cornerRadius = 14 * u }
    }
}
