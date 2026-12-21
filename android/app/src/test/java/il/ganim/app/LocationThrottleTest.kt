package il.ganim.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LocationThrottleTest {

    @Test
    fun roundsCoordinatesAndClampsAccuracyAndTimestamp() {
        assertEquals(32.70123, LocationThrottle.roundCoord(32.70123456), 1e-9)
        assertEquals(0, LocationThrottle.clampAcc(-5f))
        assertEquals(0, LocationThrottle.clampAcc(Float.NaN))
        assertEquals(15, LocationThrottle.clampAcc(14.8f))
        assertEquals(100_000, LocationThrottle.clampAcc(250_000f))
        assertEquals(1_700_000_000_000L, LocationThrottle.clampAt(1_700_000_050_000L, 1_700_000_000_000L))
    }

    @Test
    fun throttlesStationaryAndAllowsMovedOrInterval() {
        val t0 = 1_700_000_000_000L
        val a = LocationFix(32.70000, 35.44000, 12f, t0)
        // First fix always sends
        assertTrue(LocationThrottle.shouldSend(a, null, 0L, t0))

        // Same spot 30s later -> skip
        val b = LocationFix(32.70001, 35.44001, 12f, t0 + 30_000L)
        assertFalse(LocationThrottle.shouldSend(b, a, t0, t0 + 30_000L))

        // Same spot 60s later -> send
        assertTrue(LocationThrottle.shouldSend(b, a, t0, t0 + 60_000L))

        // Moved ~111m (0.001 deg lat) after 10s -> too soon (<15s)
        val moved = LocationFix(32.70100, 35.44000, 12f, t0 + 10_000L)
        assertFalse(LocationThrottle.shouldSend(moved, a, t0, t0 + 10_000L))

        // Moved ~111m after 20s -> send
        assertTrue(LocationThrottle.shouldSend(moved, a, t0, t0 + 20_000L))
    }

    @Test
    fun stationaryHeartbeatAdvancesAtEveryIntervalWhileFixesArrive() {
        assertEquals(15_000L, TripLocationService.LOCATION_MIN_TIME_MS)
        assertEquals(0f, TripLocationService.LOCATION_MIN_DISTANCE_M, 0f)

        val t0 = 1_700_000_000_000L
        var lastSentFix: LocationFix? = null
        var lastSentAt = 0L
        val writtenAts = mutableListOf<Long>()

        // Simulate stationary phone receiving fixes every 15s for 135s
        for (sec in 0..135 step 15) {
            val now = t0 + sec * 1000L
            val fix = LocationFix(32.70000, 35.44000, 10f, now)
            if (LocationThrottle.shouldSend(fix, lastSentFix, lastSentAt, now)) {
                writtenAts.add(LocationThrottle.clampAt(fix.timeMs, now))
                lastSentFix = fix
                lastSentAt = now
            }
        }

        // Expect writes at t0, t0+60s, t0+120s with strictly advancing `at`
        assertEquals(listOf(t0, t0 + 60_000L, t0 + 120_000L), writtenAts)

        // Heartbeat firing between fixes (fix arrived at +135s, heartbeat at +185s) also writes fresh `at`
        val fixAt135 = LocationFix(32.70000, 35.44000, 10f, t0 + 135_000L)
        val heartbeatNow = t0 + 185_000L
        assertTrue(LocationThrottle.shouldSend(fixAt135, lastSentFix, lastSentAt, heartbeatNow))
        assertEquals(t0 + 135_000L, LocationThrottle.clampAt(fixAt135.timeMs, heartbeatNow))

        // Unchanged fix.timeMs (GPS stopped delivering fixes) is NOT re-sent even after 120s
        assertFalse(LocationThrottle.shouldSend(fixAt135, fixAt135, heartbeatNow, heartbeatNow + 120_000L))
    }
}
