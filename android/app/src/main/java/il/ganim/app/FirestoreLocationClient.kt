package il.ganim.app

import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

enum class TripRemoteStatus {
    OUT,
    ENDED,
    NOT_FOUND,
    FORBIDDEN,
    ERROR,
}

sealed class LocationWriteResult {
    data class Ok(val refreshedToken: String? = null) : LocationWriteResult()
    data class Forbidden(val refreshedToken: String? = null) : LocationWriteResult()
    data class RetryableError(val code: Int, val refreshedToken: String? = null) : LocationWriteResult()
}

data class ManualPing(val at: Long, val by: String)

class FirestoreLocationClient(
    private val connectTimeoutMs: Int = 10_000,
    private val readTimeoutMs: Int = 10_000,
) {
    fun locDocumentUrl(session: TripSession): String =
        "${session.firestoreOrigin}/v1/projects/${session.projectId}/databases/(default)/documents/orgs/${session.oid}/locs/${session.tripId}"

    fun tripDocumentUrl(session: TripSession): String =
        "${session.firestoreOrigin}/v1/projects/${session.projectId}/databases/(default)/documents/orgs/${session.oid}/trips/${session.tripId}"

    fun teacherPingUrl(session: TripSession): String =
        "${session.firestoreOrigin}/v1/projects/${session.projectId}/databases/(default)/documents/orgs/${session.oid}/pings/${session.tripId}_teacher"

    fun parseTeacherPing(body: String, tripId: String): ManualPing? = try {
        val f = JSONObject(body).optJSONObject("fields")
        val at = f?.optJSONObject("at")?.optString("integerValue", "")?.toLongOrNull()
        val role = f?.optJSONObject("role")?.optString("stringValue", "")
        val trip = f?.optJSONObject("tripId")?.optString("stringValue", "")
        if (at == null || at <= 0L || role != "teacher" || trip != tripId) null
        else ManualPing(at, f.optJSONObject("by")?.optString("stringValue", "")?.trim()?.take(60) ?: "")
    } catch (_: Exception) {
        null
    }

    // the latest manual ping an officer or manager sent to this trip's teacher, or null when none or unreadable
    fun fetchTeacherPing(session: TripSession): ManualPing? {
        val (code, body) = sendRequest("GET", teacherPingUrl(session), session.idToken, null)
        return if (code == 200) parseTeacherPing(body, session.tripId) else null
    }

    fun buildLocPayload(fix: LocationFix, uid: String, nowMs: Long): String {
        val fields = JSONObject()
            .put("lat", JSONObject().put("doubleValue", LocationThrottle.roundCoord(fix.lat)))
            .put("lng", JSONObject().put("doubleValue", LocationThrottle.roundCoord(fix.lng)))
            .put("acc", JSONObject().put("integerValue", LocationThrottle.clampAcc(fix.acc).toString()))
            .put("at", JSONObject().put("integerValue", LocationThrottle.clampAt(fix.timeMs, nowMs).toString()))
            .put("uid", JSONObject().put("stringValue", uid))
        return JSONObject().put("fields", fields).toString()
    }

    fun putLocation(session: TripSession, fix: LocationFix, nowMs: Long): LocationWriteResult {
        val payload = buildLocPayload(fix, session.uid, nowMs)
        var token = session.idToken
        var refreshed: String? = null

        var code = sendRequest("PATCH", locDocumentUrl(session), token, payload).first
        if (code == 401 && session.refreshToken.isNotEmpty() && session.apiKey.isNotEmpty()) {
            val newToken = refreshIdToken(session)
            if (newToken != null) {
                token = newToken
                refreshed = newToken
                code = sendRequest("PATCH", locDocumentUrl(session), token, payload).first
            }
        }

        return when (code) {
            in 200..299 -> LocationWriteResult.Ok(refreshed)
            403 -> LocationWriteResult.Forbidden(refreshed)
            else -> LocationWriteResult.RetryableError(code, refreshed)
        }
    }

    fun checkTripStatus(session: TripSession): TripRemoteStatus {
        val (code, body) = sendRequest("GET", tripDocumentUrl(session), session.idToken, null)
        return when (code) {
            200 -> {
                try {
                    val status = JSONObject(body)
                        .optJSONObject("fields")
                        ?.optJSONObject("status")
                        ?.optString("stringValue", "")
                    if (status == "out") TripRemoteStatus.OUT else TripRemoteStatus.ENDED
                } catch (_: Exception) {
                    TripRemoteStatus.ERROR
                }
            }
            404 -> TripRemoteStatus.NOT_FOUND
            403, 401 -> TripRemoteStatus.FORBIDDEN
            else -> TripRemoteStatus.ERROR
        }
    }

    fun deleteLocation(session: TripSession): Boolean {
        var token = session.idToken
        var code = sendRequest("DELETE", locDocumentUrl(session), token, null).first
        if (code == 401 && session.refreshToken.isNotEmpty() && session.apiKey.isNotEmpty()) {
            val newToken = refreshIdToken(session)
            if (newToken != null) {
                token = newToken
                code = sendRequest("DELETE", locDocumentUrl(session), token, null).first
            }
        }
        return code in 200..299 || code == 404
    }

    fun refreshIdToken(session: TripSession): String? {
        if (session.refreshToken.isEmpty() || session.apiKey.isEmpty()) return null
        val url = "${session.authOrigin}/v1/token?key=${URLEncoder.encode(session.apiKey, "UTF-8")}"
        val formBody = "grant_type=refresh_token&refresh_token=${URLEncoder.encode(session.refreshToken, "UTF-8")}"
        return try {
            val conn = (URL(url).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = connectTimeoutMs
                readTimeout = readTimeoutMs
                doOutput = true
                setRequestProperty("Content-Type", "application/x-www-form-urlencoded")
            }
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(formBody) }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val body = stream?.let { BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readText() } ?: ""
            conn.disconnect()
            if (code in 200..299) {
                JSONObject(body).optString("id_token", "").takeIf { it.isNotEmpty() }
            } else {
                null
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun sendRequest(method: String, urlStr: String, idToken: String, jsonBody: String?): Pair<Int, String> {
        return try {
            val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                // HttpURLConnection on Android supports PATCH natively; set X-HTTP-Method-Override not needed on API 26+,
                // but on standard JVM HttpURLConnection PATCH may throw ProtocolException unless handled.
                connectTimeout = connectTimeoutMs
                readTimeout = readTimeoutMs
                setRequestProperty("Authorization", "Bearer $idToken")
                setRequestProperty("Accept", "application/json")
                if (method == "PATCH") {
                    try {
                        requestMethod = "PATCH"
                    } catch (_: Exception) {
                        requestMethod = "POST"
                        setRequestProperty("X-HTTP-Method-Override", "PATCH")
                    }
                } else {
                    requestMethod = method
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
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val body = stream?.let { BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readText() } ?: ""
            conn.disconnect()
            code to body
        } catch (_: Exception) {
            -1 to ""
        }
    }
}
