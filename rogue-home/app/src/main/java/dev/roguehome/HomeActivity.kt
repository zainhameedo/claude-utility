package dev.roguehome

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.speech.RecognizerIntent
import android.text.format.DateFormat
import android.view.View
import android.view.WindowManager
import java.time.ZoneId
import java.util.Date

class HomeActivity : Activity() {
    private lateinit var store: Store
    private lateinit var ui: HomeLayout
    private lateinit var media: MediaHub
    private val motion = Motion()
    private val handler = Handler(Looper.getMainLooper())
    private var where: Location? = null
    private var suggestion: Suggestion? = null
    private var playing: NowPlaying? = null

    private val tick = object : Runnable {
        override fun run() { motion.onTick(SystemClock.elapsedRealtime()); refresh(); handler.postDelayed(this, 10_000) }
    }
    private val gps = object : LocationListener {
        override fun onLocationChanged(l: Location) {
            where = l
            val before = motion.moving
            if (l.hasSpeed() && motion.onSpeed(l.speed, SystemClock.elapsedRealtime()) != before) refresh()
        }
        override fun onProviderEnabled(provider: String) {}
        override fun onProviderDisabled(provider: String) {}
        @Deprecated("Called by Android 9, which crashes if it is missing")
        override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
    }

    override fun onCreate(saved: Bundle?) {
        super.onCreate(saved)
        store = Store(this)
        ui = HomeLayout(this)
        setContentView(ui)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        ui.setOnApplyWindowInsetsListener { v, insets ->
            insets.displayCutout.let { v.setPadding(it?.safeInsetLeft ?: 0, it?.safeInsetTop ?: 0, it?.safeInsetRight ?: 0, it?.safeInsetBottom ?: 0) }
            insets
        }
        media = MediaHub(this) { now ->
            playing = now
            if (now != null && now.playing) store.musicApp = now.app
            showSong()
        }
        wire()
    }

    private fun wire() {
        ui.main.setOnClickListener { suggestion?.let { s -> go(s.query, s.placeId) } ?: whenParked { settings() } }
        ui.main.setOnLongClickListener { whenParked { settings() }; true }
        ui.others.forEach { it.setOnLongClickListener { whenParked { settings() }; true } }
        ui.song.setOnClickListener {
            if (!media.allowed) whenParked { if (!tryStart(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))) say("This device hides that setting. See the README.") }
            else musicApp()?.let(::open) ?: say("Open your music app once from Apps")
        }
        ui.prev.show(getDrawable(R.drawable.ic_prev), "Previous", showLabel = false)
        ui.next.show(getDrawable(R.drawable.ic_next), "Next", showLabel = false)
        ui.prev.setOnClickListener { media.previous() }
        ui.play.setOnClickListener { media.playPause() }
        ui.next.setOnClickListener { media.next() }
        ui.speak.show(getDrawable(R.drawable.ic_mic), "Say where", strong = true)
        ui.speak.setOnClickListener { listen() }
        ui.apps.show(getDrawable(R.drawable.ic_apps), "Apps")
        ui.apps.setOnClickListener { whenParked { startActivity(Intent(this, AppsActivity::class.java)) } }
    }

    @SuppressLint("MissingPermission")
    override fun onStart() {
        super.onStart()
        if (has(Manifest.permission.ACCESS_FINE_LOCATION)) {
            val lm = getSystemService(LocationManager::class.java)
            try {
                where = where ?: lm.getLastKnownLocation(LocationManager.GPS_PROVIDER)
                lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000, 0f, gps)
            } catch (e: IllegalArgumentException) { /* no GPS in this device */ }
        }
        media.start()
    }

    override fun onResume() { super.onResume(); showPins(); showSong(); handler.removeCallbacks(tick); tick.run() }
    override fun onPause() { handler.removeCallbacks(tick); super.onPause() }
    override fun onStop() {
        getSystemService(LocationManager::class.java).removeUpdates(gps)
        media.stop()
        super.onStop()
    }

    @Deprecated("Fine for a home screen: there is nothing to go back to")
    override fun onBackPressed() { if (!isTaskRoot) super.onBackPressed() }

    @Suppress("DEPRECATION")
    override fun onWindowFocusChanged(focused: Boolean) {
        super.onWindowFocusChanged(focused)
        if (focused) window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_FULLSCREEN or
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_LAYOUT_STABLE or
            View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
    }

    internal fun refresh(now: Long = System.currentTimeMillis()) {
        val zone = ZoneId.systemDefault()
        val night = where?.let { Sun.isNight(now, it.latitude, it.longitude) }
            ?: Sun.isNightByClock(java.time.Instant.ofEpochMilli(now).atZone(zone).hour)
        ui.palette(if (night) Palette.night else Palette.day)

        val date = Date(now)
        val time = if (DateFormat.is24HourFormat(this)) DateFormat.format("H:mm", date) else DateFormat.format("h:mm", date)
        ui.clock.show(time.toString(), DateFormat.format(DateFormat.getBestDateTimePattern(resources.configuration.locales[0], "EEEMMMd"), date).toString())

        val places = store.places
        val s = Suggest.pick(places, store.trips, upcomingEvents(now), now, zone)
        suggestion = s
        if (s == null) ui.main.show("Set up Home", "Tap to add your address", "First, one thing") else ui.main.show(s.title, s.query, s.reason)

        val rest = places.filter { it.ready && it.id != s?.placeId }
        ui.others.forEachIndexed { i, v ->
            val p = rest.getOrNull(i)
            v.visibility = if (p == null) View.GONE else View.VISIBLE
            if (p != null) { v.show(p.name, "", ""); v.setOnClickListener { go(p.address, p.id) } }
        }
        ui.apps.locked = motion.moving
        ui.requestLayout()
    }

    private fun showSong() {
        ui.song.show(playing, media.allowed)
        val on = playing?.playing == true
        ui.play.show(getDrawable(if (on) R.drawable.ic_pause else R.drawable.ic_play), if (on) "Pause" else "Play", showLabel = false)
    }

    private fun showPins() {
        val chosen = store.pins ?: SUGGESTED_PINS.filter { packageManager.getLaunchIntentForPackage(it) != null }
        val apps = chosen.mapNotNull { app(it) }.take(Store.MAX_PINS)
        ui.pins.forEachIndexed { i, v ->
            val a = apps.getOrNull(i)
            v.visibility = if (a == null) View.GONE else View.VISIBLE
            if (a != null) {
                v.show(a.icon, a.label, own = false)
                v.setOnClickListener { if (a.video) whenParked { open(a.pkg) } else open(a.pkg) }
            }
        }
        ui.requestLayout()
    }

    private fun musicApp() = playing?.app ?: store.musicApp ?: MUSIC.firstOrNull { packageManager.getLaunchIntentForPackage(it) != null }

    private fun go(query: String, placeId: Int?) {
        if (navigate(query, store.useWaze) && placeId != null) store.logTrip(placeId, System.currentTimeMillis())
    }

    private fun settings() = startActivity(Intent(this, SettingsActivity::class.java))

    private inline fun whenParked(action: () -> Unit) { if (motion.moving) say("Available when parked") else action() }

    @Suppress("DEPRECATION")
    private fun listen() {
        val i = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_PROMPT, "Where to?")
        try { startActivityForResult(i, SPEECH) } catch (e: ActivityNotFoundException) { say("Install the Google app to use voice") }
    }

    @Deprecated("Avoids pulling in a library for one call")
    override fun onActivityResult(request: Int, result: Int, data: Intent?) {
        if (request != SPEECH || result != RESULT_OK) return
        val heard = data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()?.trim().orEmpty()
        if (heard.isEmpty()) return
        val saved = store.places.find { it.ready && it.name.equals(heard, ignoreCase = true) }
        go(saved?.address ?: heard, saved?.id)
    }

    companion object {
        private const val SPEECH = 1
        private val MUSIC = listOf("com.spotify.music", "com.google.android.apps.youtube.music", "com.apple.android.music", "com.amazon.mp3", "com.pandora.android")
        private val SUGGESTED_PINS = listOf("com.google.android.apps.maps", "com.waze") + MUSIC
    }
}
