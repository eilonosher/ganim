package il.ganim.app

import org.json.JSONArray
import org.json.JSONObject

// An alert the web page asks the app to send: ntfy.sh refuses publishes from browsers, not from apps.
data class NativeAlert(val del: Boolean, val tp: String, val sid: String, val body: String?) {
    fun method(): String = if (del) "DELETE" else "POST"
    fun url(base: String = NTFY_BASE): String = if (del) "$base$tp/$sid" else base

    companion object {
        const val NTFY_BASE = "https://ntfy.sh/"
        const val MAX_DELAY_SEC = 3L * 24 * 3600 + 3600
        private val TOKEN = Regex("^[A-Za-z0-9_-]{1,128}$")
        private val CALL_ID = Regex("^[A-Za-z0-9_-]{1,40}$")

        fun isCallId(id: String?): Boolean = id != null && CALL_ID.matches(id)

        fun fromJson(json: String?, appUrl: String, nowMs: Long = System.currentTimeMillis()): NativeAlert? {
            val o = try { JSONObject(json ?: return null) } catch (_: Exception) { return null }
            val tp = o.optString("tp", "").trim()
            val sid = o.optString("sid", "").trim()
            if (!TOKEN.matches(tp) || !TOKEN.matches(sid)) return null
            if (o.optBoolean("del", false)) return NativeAlert(true, tp, sid, null)
            val title = o.optString("title", "").trim().take(200)
            val message = o.optString("message", "").trim().take(1000)
            if (message.isEmpty()) return null
            val nowSec = nowMs / 1000
            val delay = o.optLong("delay", 0L)
            if (delay != 0L && (delay < nowSec - 600 || delay > nowSec + MAX_DELAY_SEC)) return null
            val body = JSONObject()
                .put("topic", tp)
                .put("sequence_id", sid)
                .put("title", title)
                .put("message", message)
                .put("tags", JSONArray().put("warning"))
                .put("priority", 5)
            val click = o.optString("click", "").trim()
            if (click.isNotEmpty() && OriginGuard.isTrustedAppUrl(click, appUrl)) body.put("click", click)
            if (delay > 0L) body.put("delay", maxOf(delay, nowSec + 15).toString())
            return NativeAlert(false, tp, sid, body.toString())
        }
    }
}
