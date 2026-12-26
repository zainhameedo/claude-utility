package dev.roguehome

import android.content.Context

/** Everything the app remembers. It lives in one private preferences file on the device. */
class Store(context: Context) {
    private val p = context.getSharedPreferences("home", Context.MODE_PRIVATE)

    var places: List<Place>
        get() = DEFAULT_NAMES.mapIndexed { i, d -> Place(i, p.getString("name$i", d)!!, p.getString("addr$i", "")!!) }
        set(value) {
            val moved = value.filter { new -> places[new.id].let { it.ready && it.address != new.address } }.map { it.id }
            val e = p.edit()
            value.forEach { e.putString("name${it.id}", it.name).putString("addr${it.id}", it.address) }
            e.apply()
            // A new address is a different place, so its old habits no longer apply.
            if (moved.isNotEmpty()) trips = trips.filter { it.placeId !in moved }
        }

    var trips: List<Trip>
        get() = p.getString("trips", "")!!.split(';').mapNotNull { s ->
            val a = s.split(',')
            if (a.size == 2) Trip(a[0].toIntOrNull() ?: return@mapNotNull null, a[1].toLongOrNull() ?: return@mapNotNull null) else null
        }
        set(value) = p.edit().putString("trips", value.takeLast(400).joinToString(";") { "${it.placeId},${it.at}" }).apply()

    /** Tapping the same place twice in a row is one trip, not two. */
    fun logTrip(placeId: Int, at: Long) {
        val all = trips
        val last = all.lastOrNull()
        if (last != null && last.placeId == placeId && at - last.at < 45 * 60_000L) return
        trips = all + Trip(placeId, at)
    }

    /** null until the user has pinned something themselves. */
    var pins: List<String>?
        get() = p.getString("pins", null)?.split(';')?.filter { it.isNotEmpty() }
        set(value) = p.edit().putString("pins", value?.joinToString(";")).apply()

    var useWaze: Boolean
        get() = p.getBoolean("waze", false)
        set(value) = p.edit().putBoolean("waze", value).apply()

    var musicApp: String?
        get() = p.getString("music", null)
        set(value) = p.edit().putString("music", value).apply()

    companion object { val DEFAULT_NAMES = listOf("Home", "Work", "Place 3", "Place 4"); const val MAX_PINS = 3 }
}
