package dev.roguehome

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.graphics.drawable.Drawable
import android.net.Uri
import android.provider.CalendarContract.Instances
import android.widget.Toast

data class App(val pkg: String, val label: String, val icon: Drawable, val video: Boolean)

fun Context.has(permission: String) = checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED
fun Context.say(text: String) = Toast.makeText(this, text, Toast.LENGTH_SHORT).show()

fun Context.installedApps(): List<App> = packageManager
    .queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
    .map { it.activityInfo.applicationInfo }
    .distinctBy { it.packageName }
    .filter { it.packageName != packageName }
    .map(::toApp)
    .sortedBy { it.label.lowercase() }

fun Context.app(pkg: String): App? = try {
    if (packageManager.getLaunchIntentForPackage(pkg) == null) null else toApp(packageManager.getApplicationInfo(pkg, 0))
} catch (e: PackageManager.NameNotFoundException) { null }

val MUSIC = listOf("com.spotify.music", "com.google.android.apps.youtube.music", "com.apple.android.music", "com.amazon.mp3", "com.pandora.android")

/** What the user pinned, or a sensible set until they pin something. Uninstalled apps give up their slot. */
fun Context.pinned(store: Store): List<String> =
    (store.pins ?: (listOf("com.google.android.apps.maps", "com.waze") + MUSIC))
        .filter { packageManager.getLaunchIntentForPackage(it) != null }.take(Store.MAX_PINS)

private val VIDEO = setOf("com.google.android.youtube", "com.netflix.mediaclient", "com.amazon.avod.thirdpartyclient",
    "com.disney.disneyplus", "com.hulu.plus", "com.zhiliaoapp.musically", "tv.twitch.android.app")

private fun Context.toApp(i: ApplicationInfo) = App(i.packageName, i.loadLabel(packageManager).toString(), i.loadIcon(packageManager),
    i.category == ApplicationInfo.CATEGORY_VIDEO || i.packageName in VIDEO)

fun Context.open(pkg: String) {
    val intent = packageManager.getLaunchIntentForPackage(pkg)
    if (intent == null) say("That app isn't installed any more") else tryStart(intent)
}

fun Context.tryStart(intent: Intent): Boolean = try {
    startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); true
} catch (e: ActivityNotFoundException) { false } catch (e: SecurityException) { false }

/** Starts turn-by-turn in the chosen app, then falls back to anything that can show the address. */
fun Context.navigate(query: String, waze: Boolean): Boolean {
    val q = Uri.encode(query)
    val ways = buildList {
        if (waze) add(Intent(Intent.ACTION_VIEW, Uri.parse("https://waze.com/ul?q=$q&navigate=yes")).setPackage("com.waze"))
        add(Intent(Intent.ACTION_VIEW, Uri.parse("google.navigation:q=$q")).setPackage("com.google.android.apps.maps"))
        add(Intent(Intent.ACTION_VIEW, Uri.parse("google.navigation:q=$q")))
        add(Intent(Intent.ACTION_VIEW, Uri.parse("geo:0,0?q=$q")))
    }
    return ways.any { tryStart(it) }.also { if (!it) say("Install Google Maps or Waze first") }
}

fun Context.upcomingEvents(now: Long): List<Event> {
    if (!has(Manifest.permission.READ_CALENDAR)) return emptyList()
    val uri = Instances.CONTENT_URI.buildUpon().also {
        ContentUris.appendId(it, now - 10 * 60_000L); ContentUris.appendId(it, now + 120 * 60_000L)
    }.build()
    return try {
        contentResolver.query(uri, arrayOf(Instances.TITLE, Instances.EVENT_LOCATION, Instances.BEGIN),
            "${Instances.ALL_DAY}=0 AND ${Instances.VISIBLE}=1", null, Instances.BEGIN)?.use { c ->
            buildList { while (c.moveToNext()) add(Event(c.getString(0).orEmpty(), c.getString(1).orEmpty(), c.getLong(2))) }
        }.orEmpty()
    } catch (e: RuntimeException) { emptyList() } // some car boxes ship without a calendar provider
}
