package dev.roguehome

import android.app.Activity
import android.graphics.*
import android.graphics.drawable.ColorDrawable
import android.view.View
import android.widget.EditText
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File
import java.time.LocalDateTime
import java.time.ZoneId

/** Runs the real screens and saves pictures of them to app/build/screens. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w1280dp-h720dp-land-mdpi")
class ScreenTest {
    private val app get() = RuntimeEnvironment.getApplication()
    private fun at(s: String) = LocalDateTime.parse(s).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()

    @Before fun places() {
        Store(app).places = listOf(Place(0, "Home", "100 Example Street, Springfield"), Place(1, "Work", "200 Sample Avenue, Springfield"),
            Place(2, "Gym", "300 Test Road, Springfield"), Place(3, "Mom", "400 Demo Lane, Springfield"))
        shadowOf(app).checkActivities(true)
    }

    private fun shot(a: Activity, name: String) {
        shadowOf(android.os.Looper.getMainLooper()).idle()
        val v = a.window.decorView
        val b = Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888)
        v.draw(Canvas(b))
        File("build/screens").mkdirs()
        File("build/screens/$name.png").outputStream().use { b.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    private fun cover() = Bitmap.createBitmap(600, 600, Bitmap.Config.ARGB_8888).also { b ->
        val c = Canvas(b); val p = Paint(Paint.ANTI_ALIAS_FLAG)
        c.drawColor(Color.parseColor("#E4572E")); p.color = Color.parseColor("#F7D08A"); c.drawCircle(300f, 330f, 170f, p)
        p.color = Color.parseColor("#2E4057"); c.drawRect(0f, 400f, 600f, 600f, p)
    }

    private fun home(time: String, song: Boolean, name: String): HomeActivity {
        val a = Robolectric.buildActivity(HomeActivity::class.java).setup().get()
        a.refresh(at(time))
        val ui = a.layout()
        if (song) ui.song.show(NowPlaying("A Fairly Long Song Title Here", "Example Artist", cover(), true, "x"), true)
        listOf("Maps" to "#34A853", "Spotify" to "#1DB954", "Podcasts" to "#8E44AD").forEachIndexed { i, (l, c) ->
            ui.pins[i].visibility = View.VISIBLE; ui.pins[i].show(ColorDrawable(Color.parseColor(c)), l, own = false)
        }
        ui.requestLayout(); shot(a, name)
        return a
    }
    private fun Activity.layout() = (findViewById<android.view.ViewGroup>(android.R.id.content)).getChildAt(0) as HomeLayout

    @Test fun day() { home("2026-03-04T08:05", true, "day") }
    @Test fun night() { home("2026-03-04T21:40", true, "night") }
    @Test @Config(qualifiers = "w1024dp-h600dp-land-mdpi") fun smallBox() { home("2026-03-04T08:05", true, "1024x600") }
    @Test @Config(qualifiers = "w800dp-h360dp-land-xxhdpi") fun phone() { home("2026-03-04T08:05", false, "phone") }

    @Test fun firstRunLeadsToSettings() {
        Store(app).places = Store.DEFAULT_NAMES.mapIndexed { i, n -> Place(i, n, "") }
        val a = Robolectric.buildActivity(HomeActivity::class.java).setup().get()
        shot(a, "first-run")
        a.layout().main.performClick()
        assertEquals(SettingsActivity::class.java.name, shadowOf(a).nextStartedActivity.component!!.className)
    }

    @Test fun missingMapsAppIsNotRecordedAsATrip() {
        val a = home("2026-03-04T08:05", false, "tmp")
        a.layout().main.performClick()
        assertTrue(Store(app).trips.isEmpty())
    }

    @Test fun settingsSaveOnLeaving() {
        val c = Robolectric.buildActivity(SettingsActivity::class.java).setup()
        shot(c.get(), "settings")
        c.get().findViewById<EditText>(2000).setText("  5 New Street ")
        c.pause()
        assertEquals("5 New Street", Store(app).places[0].address)
    }

    @Test fun movingHouseForgetsOldHabitsOnlyForThatPlace() {
        val s = Store(app); s.trips = listOf(Trip(0, 1), Trip(1, 2))
        s.places = s.places.map { if (it.id == 0) it.copy(address = "elsewhere") else it }
        assertEquals(listOf(Trip(1, 2)), s.trips)
    }

    @Test fun firstPinKeepsTheDefaultsAndUninstalledAppsLeave() {
        val pm = shadowOf(app.packageManager)
        fun install(pkg: String) {
            val c = android.content.ComponentName(pkg, "$pkg.Main")
            pm.addActivityIfNotPresent(c)
            pm.addIntentFilterForActivity(c, android.content.IntentFilter(android.content.Intent.ACTION_MAIN).apply { addCategory(android.content.Intent.CATEGORY_LAUNCHER) })
        }
        install("com.google.android.apps.maps"); install("com.spotify.music")
        val s = Store(app)
        assertEquals(listOf("com.google.android.apps.maps", "com.spotify.music"), app.pinned(s))
        s.pins = app.pinned(s) + "gone.app"
        assertEquals(listOf("com.google.android.apps.maps", "com.spotify.music"), app.pinned(s))
    }

    @Test fun doubleTapIsOneTrip() {
        val s = Store(app); s.logTrip(1, 1_000_000_000); s.logTrip(1, 1_000_060_000)
        assertEquals(1, s.trips.size)
    }
}
