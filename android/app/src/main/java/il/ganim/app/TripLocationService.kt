package il.ganim.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledFuture
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicLong

class TripLocationService : Service() {

    companion object {
        const val ACTION_START = "il.ganim.app.action.START_TRIP"
        const val ACTION_STOP = "il.ganim.app.action.STOP_TRIP"
        const val ACTION_UPDATE_AUTH = "il.ganim.app.action.UPDATE_AUTH"

        const val EXTRA_SESSION_JSON = "session_json"
        const val EXTRA_DROP_LOC = "drop_loc"

        internal const val LOCATION_MIN_TIME_MS = 15_000L
        internal const val LOCATION_MIN_DISTANCE_M = 0f

        private const val CHANNEL_ID = "ganim_trip_location"
        private const val NOTIF_ID = 4101
        private const val HEARTBEAT_SEC = 20L
        private const val ALERT_CHANNEL_ID = "ganim_manual_alerts"
        private const val ALERT_NOTIF_ID = 4102
        internal const val PING_POLL_MS = 30_000L
        private const val TOKEN_REFRESH_MS = 45 * 60 * 1000L

        @Volatile
        var isRunning: Boolean = false
            private set

        @Volatile
        var currentStatus: String = ""
            private set

        @Volatile
        var statusListener: ((String) -> Unit)? = null

        fun start(context: Context, sessionJson: String) {
            val intent = Intent(context, TripLocationService::class.java).apply {
                action = ACTION_START
                putExtra(EXTRA_SESSION_JSON, sessionJson)
            }
            ContextCompat.startForegroundService(context, intent)
        }

        fun updateAuth(context: Context, sessionJson: String) {
            if (!isRunning) return
            val intent = Intent(context, TripLocationService::class.java).apply {
                action = ACTION_UPDATE_AUTH
                putExtra(EXTRA_SESSION_JSON, sessionJson)
            }
            context.startService(intent)
        }

        fun stop(context: Context, dropLoc: Boolean) {
            if (!isRunning) return
            val intent = Intent(context, TripLocationService::class.java).apply {
                action = ACTION_STOP
                putExtra(EXTRA_DROP_LOC, dropLoc)
            }
            context.startService(intent)
        }
    }

    private val client = FirestoreLocationClient()
    private val deadmanClient = NtfyDeadmanClient()
    private val deadman = StaleGpsRearmer(deadmanClient)
    private val generation = AtomicLong(0L)
    private val worker = Executors.newSingleThreadScheduledExecutor()
    private var heartbeat: ScheduledFuture<*>? = null

    @Volatile
    private var session: TripSession? = null

    // Only the latest single fix is kept in memory — never a route/history list.
    @Volatile
    private var latestFix: LocationFix? = null

    @Volatile
    private var lastSentFix: LocationFix? = null

    @Volatile
    private var lastSentAtMs: Long = 0L

    @Volatile
    private var lastTokenRefreshMs: Long = 0L

    @Volatile
    private var failCount: Int = 0

    @Volatile
    private var nextRetryAtMs: Long = 0L

    private var locationManager: LocationManager? = null

    // manual pings from the officer or manager reach a locked phone through the service, not the paused WebView
    private var pingSeenAtMs: Long = 0L
    private var lastPingPollMs: Long = 0L

    private val locationListener = object : LocationListener {
        override fun onLocationChanged(location: Location) {
            val now = System.currentTimeMillis()
            val fixTime = if (location.time > 1_577_836_800_000L) location.time else now
            latestFix = LocationFix(
                lat = location.latitude,
                lng = location.longitude,
                acc = location.accuracy,
                timeMs = fixTime,
            )
            emitStatus("on")
            worker.execute { maybeSend(force = lastSentAtMs == 0L) }
        }

        @Deprecated("Deprecated in Java")
        override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}

        override fun onProviderEnabled(provider: String) {}

        override fun onProviderDisabled(provider: String) {
            if (latestFix == null) emitStatus("weak")
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        locationManager = getSystemService(Context.LOCATION_SERVICE) as? LocationManager
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START -> {
                val raw = intent.getStringExtra(EXTRA_SESSION_JSON) ?: ""
                val allowLocal = BuildConfig.DEBUG && OriginGuard.isLocalOrigin(BuildConfig.APP_URL)
                val parsed = TripSession.fromJson(raw, allowLocalhost = allowLocal)
                if (parsed == null) {
                    stopCleanly(dropLoc = false)
                    return START_NOT_STICKY
                }
                startTracking(parsed)
            }
            ACTION_UPDATE_AUTH -> {
                val raw = intent.getStringExtra(EXTRA_SESSION_JSON) ?: ""
                val current = session ?: return START_NOT_STICKY
                try {
                    val obj = org.json.JSONObject(raw)
                    val newToken = obj.optString("idToken", "").trim()
                    val newRefresh = obj.optString("refreshToken", "").trim()
                    if (newToken.isNotEmpty()) {
                        session = current.copy(
                            idToken = newToken,
                            refreshToken = newRefresh.ifEmpty { current.refreshToken },
                        )
                        lastTokenRefreshMs = System.currentTimeMillis()
                    }
                } catch (_: Exception) {
                }
            }
            ACTION_STOP -> {
                val drop = intent.getBooleanExtra(EXTRA_DROP_LOC, true)
                stopCleanly(dropLoc = drop)
            }
            else -> {
                if (session == null) stopCleanly(dropLoc = false)
            }
        }
        return START_NOT_STICKY
    }

    private fun startTracking(newSession: TripSession) {
        if (!hasLocationPermission()) {
            emitStatus("off")
            stopCleanly(dropLoc = false)
            return
        }

        val notif = buildNotification()
        val fgType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION
        } else {
            0
        }
        ServiceCompat.startForeground(this, NOTIF_ID, notif, fgType)

        val sameTrip = session?.oid == newSession.oid && session?.tripId == newSession.tripId
        generation.incrementAndGet()
        isRunning = true
        session = newSession
        if (!sameTrip) {
            latestFix = null
            lastSentFix = null
            lastSentAtMs = 0L
            deadman.reset()
            pingSeenAtMs = System.currentTimeMillis()
            lastPingPollMs = 0L
        }
        lastTokenRefreshMs = System.currentTimeMillis()
        failCount = 0
        nextRetryAtMs = 0L
        emitStatus("wait")

        if (!sameTrip && newSession.staleGpsArm != null) {
            val spec = newSession.staleGpsArm
            worker.execute { deadman.rearmIfDue(spec, spec.refAtMs, System.currentTimeMillis(), force = true, auth = RelayAuth(newSession.idToken, newSession.oid)) }
        }

        registerLocationUpdates()

        heartbeat?.cancel(false)
        heartbeat = worker.scheduleWithFixedDelay(
            { onHeartbeat() },
            HEARTBEAT_SEC,
            HEARTBEAT_SEC,
            TimeUnit.SECONDS,
        )
    }

    @SuppressLint("MissingPermission")
    private fun registerLocationUpdates() {
        val lm = locationManager ?: run {
            emitStatus("none")
            return
        }
        lm.removeUpdates(locationListener)

        val providers = buildList {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                add(LocationManager.FUSED_PROVIDER)
            }
            add(LocationManager.GPS_PROVIDER)
            add(LocationManager.NETWORK_PROVIDER)
        }

        var subscribed = 0
        var bestLast: Location? = null
        val now = System.currentTimeMillis()

        for (p in providers) {
            try {
                if (!lm.allProviders.contains(p)) continue
                lm.requestLocationUpdates(p, LOCATION_MIN_TIME_MS, LOCATION_MIN_DISTANCE_M, locationListener, Looper.getMainLooper())
                subscribed++
                val last = lm.getLastKnownLocation(p)
                if (last != null && now - last.time <= 120_000L) {
                    if (bestLast == null || last.time > bestLast.time) bestLast = last
                }
            } catch (_: Exception) {
            }
        }

        if (subscribed == 0) {
            emitStatus("none")
            return
        }

        if (bestLast != null) {
            latestFix = LocationFix(
                lat = bestLast.latitude,
                lng = bestLast.longitude,
                acc = bestLast.accuracy,
                timeMs = bestLast.time,
            )
            emitStatus("on")
            worker.execute { maybeSend(force = true) }
        }
    }

    private fun onHeartbeat() {
        val s = session ?: return
        val now = System.currentTimeMillis()
        if (now - lastTokenRefreshMs > TOKEN_REFRESH_MS && s.refreshToken.isNotEmpty()) {
            val fresh = client.refreshIdToken(s)
            if (fresh != null) {
                session = s.copy(idToken = fresh)
                lastTokenRefreshMs = now
            }
        }
        pollManualPing(session ?: s, now)
        if (latestFix == null) {
            emitStatus("weak")
            return
        }
        maybeSend(force = false)
    }

    private fun pollManualPing(s: TripSession, now: Long) {
        if (now - lastPingPollMs < PING_POLL_MS) return
        lastPingPollMs = now
        val ping = try { client.fetchTeacherPing(s) } catch (_: Exception) { null } ?: return
        if (ping.at <= pingSeenAtMs) return
        pingSeenAtMs = ping.at
        showManualAlert(ping)
    }

    private fun showManualAlert(ping: ManualPing) {
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) return
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val openIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pi = PendingIntent.getActivity(this, 1, openIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val text = if (ping.by.isNotEmpty()) getString(R.string.alert_text_by, ping.by) else getString(R.string.alert_text)
        val n = NotificationCompat.Builder(this, ALERT_CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification_pin)
            .setContentTitle(getString(R.string.alert_title))
            .setContentText(text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(text))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setAutoCancel(true)
            .setContentIntent(pi)
            .build()
        nm.notify(ALERT_NOTIF_ID, n)
    }

    private fun maybeSend(force: Boolean) {
        val s = session ?: return
        val fix = latestFix ?: return
        val now = System.currentTimeMillis()
        if (now < nextRetryAtMs) return
        if (!LocationThrottle.shouldSend(fix, lastSentFix, lastSentAtMs, now, force = force)) return

        when (val res = client.putLocation(s, fix, now)) {
            is LocationWriteResult.Ok -> {
                if (res.refreshedToken != null) {
                    session = s.copy(idToken = res.refreshedToken)
                    lastTokenRefreshMs = now
                }
                lastSentFix = fix
                lastSentAtMs = now
                failCount = 0
                nextRetryAtMs = 0L
                emitStatus("on")
                s.staleGpsArm?.let { spec ->
                    val writtenAtMs = LocationThrottle.clampAt(fix.timeMs, now)
                    deadman.rearmIfDue(spec, writtenAtMs, now, force = false, auth = RelayAuth(session?.idToken ?: s.idToken, s.oid))
                }
            }
            is LocationWriteResult.Forbidden -> {
                val activeSession = if (res.refreshedToken != null) {
                    s.copy(idToken = res.refreshedToken).also { session = it }
                } else {
                    s
                }
                // If the trip was ended or the teacher was disconnected, stop automatically.
                when (client.checkTripStatus(activeSession)) {
                    TripRemoteStatus.ENDED, TripRemoteStatus.FORBIDDEN -> {
                        stopCleanly(dropLoc = true)
                    }
                    else -> scheduleBackoff(now)
                }
            }
            is LocationWriteResult.RetryableError -> {
                if (res.refreshedToken != null) {
                    session = s.copy(idToken = res.refreshedToken)
                    lastTokenRefreshMs = now
                }
                scheduleBackoff(now)
            }
        }
    }

    private fun scheduleBackoff(now: Long) {
        val shift = failCount.coerceAtMost(5)
        failCount++
        val delayMs = (3_000L shl shift).coerceAtMost(60_000L)
        nextRetryAtMs = now + delayMs
    }

    private fun stopCleanly(dropLoc: Boolean) {
        val stopGen = generation.incrementAndGet()
        val toDelete = if (dropLoc) session else null
        isRunning = false
        session = null
        latestFix = null
        lastSentFix = null
        lastSentAtMs = 0L
        failCount = 0
        nextRetryAtMs = 0L
        currentStatus = ""
        deadman.reset()

        heartbeat?.cancel(false)
        heartbeat = null
        try {
            locationManager?.removeUpdates(locationListener)
        } catch (_: Exception) {
        }

        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)

        if (toDelete != null) {
            worker.execute {
                try {
                    client.deleteLocation(toDelete)
                } catch (_: Exception) {
                }
                try {
                    toDelete.staleGpsArm?.let { deadmanClient.cancel(it, RelayAuth(toDelete.idToken, toDelete.oid)) }
                } catch (_: Exception) {
                } finally {
                    if (generation.get() == stopGen && !isRunning) {
                        stopSelf()
                    }
                }
            }
        } else {
            if (generation.get() == stopGen && !isRunning) {
                stopSelf()
            }
        }
    }

    private fun hasLocationPermission(): Boolean {
        val fine = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        val coarse = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
        return fine || coarse
    }

    private fun emitStatus(st: String) {
        currentStatus = st
        statusListener?.invoke(st)
    }

    private fun createNotificationChannel() {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val channel = NotificationChannel(
            CHANNEL_ID,
            getString(R.string.notif_channel_name),
            NotificationManager.IMPORTANCE_LOW,
        ).apply {
            description = getString(R.string.notif_channel_desc)
            setShowBadge(false)
        }
        nm.createNotificationChannel(channel)
        val alerts = NotificationChannel(
            ALERT_CHANNEL_ID,
            getString(R.string.alert_channel_name),
            NotificationManager.IMPORTANCE_HIGH,
        ).apply {
            description = getString(R.string.alert_channel_desc)
            enableVibration(true)
        }
        nm.createNotificationChannel(alerts)
    }

    private fun buildNotification(): Notification {
        val openIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pi = PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification_pin)
            .setContentTitle(getString(R.string.notif_title))
            .setContentText(getString(R.string.notif_text))
            .setStyle(NotificationCompat.BigTextStyle().bigText(getString(R.string.notif_text)))
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(pi)
            .addAction(0, getString(R.string.notif_open_action), pi)
            .build()
    }

    override fun onDestroy() {
        isRunning = false
        currentStatus = ""
        heartbeat?.cancel(false)
        try {
            locationManager?.removeUpdates(locationListener)
        } catch (_: Exception) {
        }
        worker.shutdownNow()
        super.onDestroy()
    }
}
