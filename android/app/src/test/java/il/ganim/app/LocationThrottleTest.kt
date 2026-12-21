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
}
