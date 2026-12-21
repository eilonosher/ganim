package il.ganim.app

import org.json.JSONArray
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URI
import java.net.URL
import kotlin.math.roundToLong

data class DeadmanDelete(
    val tp: String,
    val sid: String,
)

data class DeadmanPost(
    val tp: String,
    val sid: String,
    val title: String,
    val message: String,
    val offsetMs: Long,
)

data class RelayAuth(val idToken: String, val oid: String)

data class StaleGpsArmSpec(
    val ntfyBase: String,
    val throttleMs: Long,
    val refAtMs: Long,
    val click: String,
    val dels: List<DeadmanDelete>,
    val posts: List<DeadmanPost>,
) {
    companion object {
        private val TOKEN_REGEX = Regex("^[A-Za-z0-9_-]{1,128}$")
        private val LOCAL_HOSTS = setOf("127.0.0.1", "localhost", "10.0.2.2")
        private const val DEFAULT_THROTTLE_MS = 150_000L
        // pinned to the Ganim alerts service (Cloudflare Workers) so Firebase ID tokens can never be sent to an attacker's workers.dev subdomain
        private const val RELAY_ORIGIN = "https://ganim-alerts.ganim-il.workers.dev"
        private val TRUSTED_CLICK_HOSTS = setOf(
            "ganim-app.web.app",
            "ganim-app.firebaseapp.com",
            "gan-tiyulim-db.web.app",
            "gan-tiyulim-db.firebaseapp.com",
            "ganim-app-dev.web.app",
            "ganim-app-dev.firebaseapp.com",
            "eilontomerrest.web.app",
            "eilontomerrest.firebaseapp.com",
        )

        private fun sanitizeClickUrl(raw: String, allowLocalhost: Boolean): String {
            val trimmed = raw.trim().take(512)
            if (trimmed.isEmpty()) return ""
            return try {
                val uri = URI(trimmed)
                val host = uri.host?.lowercase() ?: return ""
                val scheme = uri.scheme?.lowercase() ?: return ""
                if (scheme == "https" && host in TRUSTED_CLICK_HOSTS) return trimmed
                if (allowLocalhost && scheme == "http" && host in LOCAL_HOSTS) return trimmed
                ""
            } catch (_: Exception) {
                ""
            }
        }

        fun fromJson(obj: JSONObject?, allowLocalhost: Boolean = false, fallbackNowMs: Long = System.currentTimeMillis()): StaleGpsArmSpec? {
            if (obj == null) return null
            val rawBase = obj.optString("ntfyBase", "").trim()
            val ntfyBase = normalizeAndValidateBase(rawBase, allowLocalhost) ?: return null
            val throttleMs = obj.optLong("throttleMs", DEFAULT_THROTTLE_MS).coerceIn(1_000L, 3_600_000L)
            val explicitRefAt = obj.optLong("refAt", 0L)
            val click = sanitizeClickUrl(obj.optString("click", ""), allowLocalhost)

            val dels = mutableListOf<DeadmanDelete>()
            val delsArr = obj.optJSONArray("dels")
            if (delsArr != null) {
                for (i in 0 until delsArr.length()) {
                    val item = delsArr.optJSONObject(i) ?: continue
                    val tp = item.optString("tp", "").trim()
                    val sid = item.optString("sid", "").trim()
                    if (TOKEN_REGEX.matches(tp) && TOKEN_REGEX.matches(sid)) {
                        dels.add(DeadmanDelete(tp = tp, sid = sid))
                    }
                }
            }

            val posts = mutableListOf<DeadmanPost>()
            val postsArr = obj.optJSONArray("posts")
            var inferredRefAt = explicitRefAt
            if (postsArr != null) {
                for (i in 0 until postsArr.length()) {
                    val item = postsArr.optJSONObject(i) ?: continue
                    if (!includesNtfyChannel(item.optJSONArray("channels"))) continue
                    val tp = item.optString("tp", "").trim()
                    val sid = item.optString("sid", "").trim()
                    if (!TOKEN_REGEX.matches(tp) || !TOKEN_REGEX.matches(sid)) continue
                    val title = item.optString("title", "").trim().take(200)
                    val message = item.optString("message", "").trim().take(1000)
                    val at = item.optLong("at", item.optLong("dueAt", 0L))
                    val ref = when {
                        explicitRefAt > 0L -> explicitRefAt
                        item.optLong("plannedAt", 0L) > 0L -> item.optLong("plannedAt", 0L)
                        else -> fallbackNowMs
                    }
                    if (inferredRefAt <= 0L) inferredRefAt = ref
                    val offsetMs = (at - ref).coerceAtLeast(0L)
                    posts.add(DeadmanPost(tp = tp, sid = sid, title = title, message = message, offsetMs = offsetMs))
                }
            }

            if (dels.isEmpty() && posts.isEmpty()) return null
            val refAtMs = if (inferredRefAt > 0L) inferredRefAt else fallbackNowMs
            return StaleGpsArmSpec(
                ntfyBase = ntfyBase,
                throttleMs = throttleMs,
                refAtMs = refAtMs,
                click = click,
                dels = dels,
                posts = posts,
            )
        }

        private fun includesNtfyChannel(channels: JSONArray?): Boolean {
            if (channels == null) return true
            for (i in 0 until channels.length()) {
                if (channels.optString(i) == "ntfy") return true
            }
            return false
        }

        fun normalizeAndValidateBase(raw: String, allowLocalhost: Boolean): String? {
            if (raw.isEmpty()) return null
            val trimmed = raw.trimEnd('/')
            if (trimmed == "https://ntfy.sh") return "https://ntfy.sh/"
            if (trimmed == RELAY_ORIGIN) return "$trimmed/"
            if (!allowLocalhost) return null
            return try {
                val uri = URI(trimmed)
                if (uri.scheme == "http" && uri.host in LOCAL_HOSTS && uri.port in 1..65535) {
                    "$trimmed/"
                } else {
                    null
                }
            } catch (_: Exception) {
                null
            }
        }
    }
}

class NtfyDeadmanClient(
    private val connectTimeoutMs: Int = 10_000,
    private val readTimeoutMs: Int = 10_000,
) {
    fun deleteUrl(spec: StaleGpsArmSpec, del: DeadmanDelete): String =
        "${spec.ntfyBase}${del.tp}/${del.sid}"

    fun postUrl(spec: StaleGpsArmSpec): String = spec.ntfyBase

    fun buildPostPayload(spec: StaleGpsArmSpec, post: DeadmanPost, locAtMs: Long, nowMs: Long): String {
        val dueAtMs = maxOf(locAtMs + post.offsetMs, nowMs + 15_000L)
        val delaySec = (dueAtMs / 1000.0).roundToLong().toString()
        return JSONObject()
            .put("topic", post.tp)
            .put("sequence_id", post.sid)
            .put("title", post.title)
            .put("message", post.message)
            .apply {
                if (spec.click.isNotEmpty()) put("click", spec.click)
            }
            .put("tags", JSONArray().put("warning"))
            .put("priority", 5)
            .put("delay", delaySec)
            .toString()
    }

    fun rearm(spec: StaleGpsArmSpec, locAtMs: Long, nowMs: Long, auth: RelayAuth? = null): Boolean {
        val futurePosts = spec.posts.filter { locAtMs + it.offsetMs > nowMs }
        if (futurePosts.isEmpty()) return false
        for (del in spec.dels) {
            send("DELETE", deleteUrl(spec, del), null, auth)
        }
        var allOk = true
        for (post in futurePosts) {
            val payload = buildPostPayload(spec, post, locAtMs, nowMs)
            val code = send("POST", postUrl(spec), payload, auth)
            if (code !in 200..299) allOk = false
        }
        return allOk
    }

    fun cancel(spec: StaleGpsArmSpec, auth: RelayAuth? = null): Boolean {
        var allOk = true
        for (del in spec.dels) {
            val code = send("DELETE", deleteUrl(spec, del), null, auth)
            if (code !in 200..299 && code != 404) allOk = false
        }
        return allOk
    }

    fun send(method: String, urlStr: String, jsonBody: String?, auth: RelayAuth? = null): Int {
        return try {
            val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                requestMethod = method
                connectTimeout = connectTimeoutMs
                readTimeout = readTimeoutMs
                // only the alerts service gets the sign-in; ntfy.sh never does
                if (auth != null && !urlStr.startsWith(NativeAlert.NTFY_BASE)) {
                    setRequestProperty("Authorization", "Bearer ${auth.idToken}")
                    if (auth.oid.isNotEmpty()) setRequestProperty("X-Ganim-Org", auth.oid)
                }
                if (jsonBody != null) {
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json; charset=utf-8")
                }
            }
            if (jsonBody != null) {
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(jsonBody) }
            }
            val code = conn.responseCode
            try {
                (if (code in 200..299) conn.inputStream else conn.errorStream)?.close()
            } catch (_: Exception) {
            }
            conn.disconnect()
            code
        } catch (_: Exception) {
            -1
        }
    }
}

class StaleGpsRearmer(
    private val client: NtfyDeadmanClient = NtfyDeadmanClient(),
) {
    @Volatile
    var lastRearmAtMs: Long = 0L
        private set

    @Volatile
    var lastArmedLocAtMs: Long = 0L
        private set

    fun reset() {
        lastRearmAtMs = 0L
        lastArmedLocAtMs = 0L
    }

    fun shouldRearm(spec: StaleGpsArmSpec, locAtMs: Long, nowMs: Long, force: Boolean = false): Boolean {
        if (spec.posts.isEmpty()) return false
        if (!force && lastArmedLocAtMs > 0L && locAtMs <= lastArmedLocAtMs) return false
        if (force || lastRearmAtMs <= 0L) return true
        return (nowMs - lastRearmAtMs) >= spec.throttleMs
    }

    fun rearmIfDue(spec: StaleGpsArmSpec, locAtMs: Long, nowMs: Long, force: Boolean = false, auth: RelayAuth? = null): Boolean {
        if (!shouldRearm(spec, locAtMs, nowMs, force)) return false
        val ok = client.rearm(spec, locAtMs, nowMs, auth)
        if (ok) {
            lastRearmAtMs = nowMs
            lastArmedLocAtMs = locAtMs
        }
        return ok
    }

    fun cancel(spec: StaleGpsArmSpec, auth: RelayAuth? = null): Boolean {
        lastRearmAtMs = 0L
        lastArmedLocAtMs = 0L
        return client.cancel(spec, auth)
    }
}
