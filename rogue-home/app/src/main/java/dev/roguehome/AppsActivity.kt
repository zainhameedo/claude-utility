package dev.roguehome

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.widget.AbsListView
import android.widget.BaseAdapter
import android.widget.GridView
import android.widget.LinearLayout
import android.widget.TextView

/** Every installed app. Tap opens it, press and hold puts it on the home screen. */
class AppsActivity : Activity() {
    private lateinit var store: Store
    private var apps = emptyList<App>()
    private val adapter = object : BaseAdapter() {
        override fun getCount() = apps.size
        override fun getItem(i: Int) = apps[i]
        override fun getItemId(i: Int) = i.toLong()
        override fun getView(i: Int, old: View?, parent: ViewGroup): View {
            val v = old as? ButtonView ?: ButtonView(this@AppsActivity).also {
                it.palette = Palette.night; it.scale(unit()); it.isFocusable = false
                it.layoutParams = AbsListView.LayoutParams(-1, (108 * unit()).toInt())
            }
            val a = apps[i]
            v.show(a.icon, (if (a.pkg in pinned()) "\u2605 " else "") + a.label, own = false)
            return v
        }
    }

    private fun pinned() = pinned(store)

    // Opened while parked, it shouldn't still be up once the car is moving.
    private val close = Runnable { finish() }
    private fun restartTimer() { window.decorView.removeCallbacks(close); window.decorView.postDelayed(close, 30_000) }
    override fun onUserInteraction() { super.onUserInteraction(); restartTimer() }
    override fun onPause() { window.decorView.removeCallbacks(close); super.onPause() }

    override fun onCreate(saved: Bundle?) {
        super.onCreate(saved)
        Type.load(this); store = Store(this)
        val u = unit(); val m = (22 * u).toInt()
        val head = LinearLayout(this).apply {
            setPadding(m, m, m, m)
            addView(TextView(context).apply {
                text = "Press and hold an app to pin it to the home screen"
                typeface = Type.medium; setTextColor(Palette.night.soft); setTextSize(0, 30 * u)
            }, LinearLayout.LayoutParams(0, -2, 1f))
            addView(pill("Settings") { startActivity(Intent(context, SettingsActivity::class.java)) })
            addView(pill("Done") { finish() }, LinearLayout.LayoutParams(-2, -2).apply { marginStart = m })
            gravity = android.view.Gravity.CENTER_VERTICAL
        }
        val grid = GridView(this).apply {
            numColumns = 4; horizontalSpacing = (16 * u).toInt(); verticalSpacing = (16 * u).toInt()
            setPadding(m, 0, m, m); clipToPadding = false
            adapter = this@AppsActivity.adapter
            setOnItemClickListener { _, _, i, _ -> open(apps[i].pkg) }
            setOnItemLongClickListener { _, _, i, _ -> togglePin(apps[i]); true }
        }
        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; setBackgroundColor(Palette.night.bg); fitsSystemWindows = true
            addView(head); addView(grid, LinearLayout.LayoutParams(-1, 0, 1f))
        })
    }

    override fun onResume() { super.onResume(); apps = installedApps(); adapter.notifyDataSetChanged(); restartTimer() }

    private fun togglePin(a: App) {
        val now = pinned()
        when {
            a.pkg in now -> { store.pins = now - a.pkg; say("${a.label} unpinned") }
            now.size >= Store.MAX_PINS -> say("Unpin one first. The home screen holds ${Store.MAX_PINS}.")
            else -> { store.pins = now + a.pkg; say("${a.label} pinned") }
        }
        adapter.notifyDataSetChanged()
    }
}

internal fun Activity.pill(label: String, onClick: () -> Unit) = TextView(this).apply {
    val u = unit()
    text = label; typeface = Type.medium; setTextColor(Palette.night.onAccent); setTextSize(0, 30 * u)
    setPadding((32 * u).toInt(), (20 * u).toInt(), (32 * u).toInt(), (20 * u).toInt())
    background = android.graphics.drawable.GradientDrawable().apply { setColor(Palette.day.accent); cornerRadius = 16 * u }
    isFocusable = true; setOnClickListener { onClick() }
}
