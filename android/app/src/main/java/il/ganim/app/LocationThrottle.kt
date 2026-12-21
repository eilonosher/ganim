package il.ganim.app

import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.roundToLong

data class LocationFix(
    val lat: Double,
    val lng: Double,
    val acc: Float,
    val timeMs: Long,
)

object LocationThrottle {
    const val DEFAULT_INTERVAL_MS = 60_000L
    const val DEFAULT_MOVED_METRES = 40.0
    const val DEFAULT_MIN_MOVE_INTERVAL_MS = 15_000L

    fun roundCoord(v: Double): Double = (v * 1e5).roundToLong() / 1e5

    fun clampAcc(acc: Float): Int {
        if (!acc.isFinite() || acc < 0f) return 0
        return min(100_000, acc.roundToInt())
    }

    fun clampAt(fixTimeMs: Long, nowMs: Long): Long = min(nowMs, fixTimeMs)

    fun metresBetween(a: LocationFix, b: LocationFix): Double {
        val r = Math.PI / 180.0
        val x = (b.lng - a.lng) * r * cos((a.lat + b.lat) * r / 2.0)
        val y = (b.lat - a.lat) * r
        return hypot(x, y) * 6_371_000.0
    }

    fun shouldSend(
        fix: LocationFix,
        lastSent: LocationFix?,
        lastSentAtMs: Long,
        nowMs: Long,
        force: Boolean = false,
        intervalMs: Long = DEFAULT_INTERVAL_MS,
        movedMetres: Double = DEFAULT_MOVED_METRES,
        minMoveIntervalMs: Long = DEFAULT_MIN_MOVE_INTERVAL_MS,
    ): Boolean {
        if (force || lastSent == null || lastSentAtMs <= 0L) return true
        if (fix.timeMs <= lastSent.timeMs) return false
        val elapsed = nowMs - lastSentAtMs
        if (elapsed >= intervalMs) return true
        val moved = metresBetween(lastSent, fix) > movedMetres && elapsed > minMoveIntervalMs
        return moved
    }
}
