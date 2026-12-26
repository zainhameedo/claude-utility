package dev.roguehome

import org.junit.Assert.*
import org.junit.Test
import java.time.LocalDateTime
import java.time.ZoneId

class LogicTest {
    private val zone = ZoneId.of("America/Chicago")
    private fun at(s: String) = LocalDateTime.parse(s).atZone(zone).toInstant().toEpochMilli()
    private val places = listOf(Place(0, "Home", "1 A St"), Place(1, "Work", "2 B St"), Place(2, "Gym", "3 C St"), Place(3, "Empty", ""))
    private fun pick(now: String, trips: List<Trip> = emptyList(), events: List<Event> = emptyList(), p: List<Place> = places) =
        Suggest.pick(p, trips, events, at(now), zone)

    @Test fun nothingSavedMeansNoSuggestion() = assertNull(pick("2026-03-04T08:00", p = listOf(Place(0, "Home", ""))))

    @Test fun firstDayGuesses() {
        assertEquals("Work", pick("2026-03-04T08:00")!!.title) // Wednesday morning
        assertEquals("Home", pick("2026-03-04T17:30")!!.title)
        assertEquals("Home", pick("2026-03-07T08:00")!!.title) // Saturday
        assertEquals("Go to", pick("2026-03-04T08:00")!!.reason)
    }

    @Test fun learnsAWeeklyHabit() {
        val gym = listOf("2026-02-10", "2026-02-17", "2026-02-24").map { Trip(2, at("${it}T18:00")) }
        val s = pick("2026-03-03T18:10", gym)!! // the next Tuesday
        assertEquals("Gym", s.title); assertEquals("Usual around now", s.reason)
        assertEquals("Home", pick("2026-03-03T22:30", gym)!!.title)
    }

    @Test fun oldHabitsFade() {
        val old = (1..3).map { Trip(2, at("2025-09-0${it}T18:00")) }
        assertEquals("Home", pick("2026-03-03T18:00", old)!!.title)
    }

    @Test fun gasStopKeepsTheTrip() {
        val s = pick("2026-03-04T08:20", listOf(Trip(2, at("2026-03-04T08:00"))))!!
        assertEquals("Gym", s.title); assertEquals("Continue to", s.reason)
    }

    @Test fun doesNotSuggestWhereYouAre() {
        val trips = listOf("02", "03", "04").map { Trip(1, at("2026-03-${it}T08:00")) }
        assertEquals("Home", pick("2026-03-04T09:30", trips)!!.title)
        assertEquals("Work", pick("2026-03-05T08:00", trips)!!.title) // next morning it's back
    }

    @Test fun calendarWinsOnlyWhenDrivable() {
        val t = at("2026-03-04T09:00")
        assertEquals("Dentist", pick("2026-03-04T08:00", events = listOf(Event("Dentist", "9 D St", t)))!!.title)
        for (l in listOf("", "https://zoom.us/j/1", "Zoom", "Microsoft Teams Meeting"))
            assertEquals(l, "Work", pick("2026-03-04T08:00", events = listOf(Event("Standup", l, t)))!!.title)
        assertEquals("Home", pick("2026-03-04T17:00", events = listOf(Event("Late", "9 D St", at("2026-03-04T21:00"))))!!.title)
    }

    @Test fun redLightStaysLockedParkingUnlocks() {
        val m = Motion()
        assertTrue(m.onSpeed(15f, 0)); assertTrue(m.onSpeed(0f, 1_000)); assertTrue(m.onSpeed(0f, 15_000))
        assertTrue(m.onSpeed(10f, 16_000)); assertTrue(m.onSpeed(0f, 30_000)); assertFalse(m.onSpeed(0f, 51_000))
    }

    @Test fun lostGpsUnlocksEventually() {
        val m = Motion(); m.onSpeed(15f, 0)
        assertTrue(m.onTick(60_000)); assertFalse(m.onTick(200_000))
    }

    @Test fun sunset() {
        // Chicago, 21 June 2026: sunrise about 5:16, sunset about 20:29 local.
        fun night(s: String) = Sun.isNight(at(s), 41.88, -87.63)
        assertTrue(night("2026-06-21T05:05")); assertFalse(night("2026-06-21T05:27"))
        assertFalse(night("2026-06-21T20:18")); assertTrue(night("2026-06-21T20:40"))
        // 21 December: sunset about 16:23.
        assertFalse(night("2026-12-21T16:12")); assertTrue(night("2026-12-21T16:34"))
    }
}
