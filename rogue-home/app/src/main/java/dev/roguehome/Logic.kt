package dev.roguehome

import java.time.DayOfWeek
import java.time.Instant
import java.time.ZoneId
import java.time.ZonedDateTime
import kotlin.math.*

/** Everything here is plain Kotlin with no Android in it, so it can be tested directly. */

data class Place(val id: Int, val name: String, val address: String) {
    val ready get() = address.isNotBlank()
}

data class Trip(val placeId: Int, val at: Long)

data class Event(val title: String, val location: String, val start: Long)

data class Suggestion(val title: String, val query: String, val reason: String, val placeId: Int?)

object Suggest {
    const val HOME = 0
    const val WORK = 1
    private const val MINUTE = 60_000L
    private const val DAY = 24 * 60 * MINUTE

    /** The one destination worth the big sign, or null if no address has been saved. */
    fun pick(places: List<Place>, trips: List<Trip>, events: List<Event>, now: Long, zone: ZoneId): Suggestion? {
        val last = trips.maxByOrNull { it.at }
        val sinceLast = last?.let { now - it.at } ?: Long.MAX_VALUE

        // A stop for gas shouldn't lose the trip you are in the middle of.
        if (last != null && sinceLast in 0 until 45 * MINUTE) {
            places.find { it.id == last.placeId && it.ready }
                ?.let { return Suggestion(it.name, it.address, "Continue to", it.id) }
        }

        events.filter { isPhysical(it.location) && it.start - now in -10 * MINUTE..120 * MINUTE }
            .minByOrNull { it.start }
            ?.let { return Suggestion(it.title.ifBlank { "Next event" }, it.location, "Next on your calendar", null) }

        val t = Instant.ofEpochMilli(now).atZone(zone)
        val best = places.filter { it.ready }.map { p ->
            val learned = trips.filter { it.placeId == p.id }.sumOf { weight(it, now, t, zone) }
            var score = learned + prior(p.id, t)
            // You are probably still at the last place you drove to.
            if (p.id == last?.placeId && sinceLast < 16 * 60 * MINUTE) score *= 0.1
            Triple(p, score, learned)
        }.maxByOrNull { it.second } ?: return null
        val reason = if (best.third >= 1.0) "Usual around now" else "Go to"
        return Suggestion(best.first.name, best.first.address, reason, best.first.id)
    }

    private fun weight(trip: Trip, now: Long, t: ZonedDateTime, zone: ZoneId): Double {
        val then = Instant.ofEpochMilli(trip.at).atZone(zone)
        val gap = abs(minuteOfDay(t) - minuteOfDay(then)).let { min(it, 1440 - it) }
        val time = exp(-(gap / 60.0).pow(2) / 2)
        val day = when {
            then.dayOfWeek == t.dayOfWeek -> 1.0
            weekend(then) == weekend(t) -> 0.6
            else -> 0.15
        }
        val age = max(0L, now - trip.at) / DAY.toDouble()
        return time * day * 0.5.pow(age / 30)
    }

    /** A sensible guess before there is any history. */
    private fun prior(id: Int, t: ZonedDateTime): Double = when (id) {
        WORK -> if (!weekend(t) && t.hour in 5..10) 0.4 else 0.05
        HOME -> 0.3
        else -> 0.01
    }

    private fun minuteOfDay(t: ZonedDateTime) = t.hour * 60 + t.minute
    private fun weekend(t: ZonedDateTime) = t.dayOfWeek == DayOfWeek.SATURDAY || t.dayOfWeek == DayOfWeek.SUNDAY

    /** Calendar "locations" are often video links or rooms you can't drive to. */
    fun isPhysical(location: String): Boolean {
        val s = location.trim().lowercase()
        return s.isNotEmpty() && "://" !in s &&
            listOf("zoom", "microsoft teams", "google meet", "webex", "online", "virtual", "phone").none { s.startsWith(it) }
    }
}

/** Speed to moving/parked. Needs a real stop before unlocking, so a red light doesn't open the app drawer. */
class Motion {
    var moving = false; private set
    private var slowSince = -1L
    private var lastFix = -1L

    fun onSpeed(metersPerSecond: Float, at: Long): Boolean {
        lastFix = at
        if (metersPerSecond > 3f) { moving = true; slowSince = -1 }
        else if (moving && metersPerSecond < 1f) {
            if (slowSince < 0) slowSince = at
            if (at - slowSince >= STOP_MS) { moving = false; slowSince = -1 }
        } else slowSince = -1
        return moving
    }

    /** Without this, losing GPS (a garage) would leave the screen locked for good. */
    fun onTick(at: Long): Boolean {
        if (moving && at - lastFix > LOST_MS) { moving = false; slowSince = -1 }
        return moving
    }

    companion object { const val STOP_MS = 20_000L; const val LOST_MS = 180_000L }
}

object Sun {
    /** True when the sun is below the horizon. Accurate to a few minutes, which is plenty for dimming. */
    fun isNight(now: Long, lat: Double, lon: Double): Boolean {
        val d = now / 86_400_000.0 - 10957.5 // days since J2000
        val g = Math.toRadians(357.529 + 0.98560028 * d)
        val l = Math.toRadians(280.459 + 0.98564736 * d + 1.915 * sin(g) + 0.020 * sin(2 * g))
        val e = Math.toRadians(23.439)
        val ra = atan2(cos(e) * sin(l), cos(l))
        val dec = asin(sin(e) * sin(l))
        val sidereal = Math.toRadians(280.46062 + 360.98564737 * d + lon)
        val h = sidereal - ra
        val alt = asin(sin(Math.toRadians(lat)) * sin(dec) + cos(Math.toRadians(lat)) * cos(dec) * cos(h))
        return Math.toDegrees(alt) < -0.8
    }

    fun isNightByClock(hour: Int) = hour < 7 || hour >= 19
}
