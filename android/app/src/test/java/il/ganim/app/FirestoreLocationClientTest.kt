package il.ganim.app

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.InetAddress
import java.net.ServerSocket
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicReference

class FirestoreLocationClientTest {

    @Test
    fun payloadHasExactFiveFieldsAndNoRouteHistory() {
        val client = FirestoreLocationClient()
        val fix = LocationFix(32.701234, 35.441236, 14.6f, 1_750_000_000_000L)
        val json = JSONObject(client.buildLocPayload(fix, "teacher-uid", 1_750_000_005_000L))
        val fields = json.getJSONObject("fields")
        assertEquals(setOf("lat", "lng", "acc", "at", "uid"), fields.keySet())
        assertEquals(32.70123, fields.getJSONObject("lat").getDouble("doubleValue"), 1e-9)
        assertEquals(35.44124, fields.getJSONObject("lng").getDouble("doubleValue"), 1e-9)
        assertEquals("15", fields.getJSONObject("acc").getString("integerValue"))
        assertEquals("1750000000000", fields.getJSONObject("at").getString("integerValue"))
        assertEquals("teacher-uid", fields.getJSONObject("uid").getString("stringValue"))
    }

    @Test
    fun refreshesExpiredTokenAndDeletesLocation() {
        val server = ServerSocket(0, 10, InetAddress.getByName("127.0.0.1"))
        val port = server.localPort
        val running = AtomicBoolean(true)
        val patchCount = AtomicInteger(0)
        val lastMethod = AtomicReference("")
        val lastAuth = AtomicReference("")

        val thread = Thread {
            while (running.get()) {
                val socket = try {
                    server.accept()
                } catch (_: Exception) {
                    break
                }
                socket.use { s ->
                    val reader = BufferedReader(InputStreamReader(s.getInputStream(), Charsets.UTF_8))
                    val reqLine = reader.readLine() ?: return@use
                    val parts = reqLine.split(" ")
                    val rawMethod = parts.getOrElse(0) { "" }
                    val path = parts.getOrElse(1) { "" }
                    val headers = mutableMapOf<String, String>()
                    var contentLength = 0
                    while (true) {
                        val line = reader.readLine() ?: break
                        if (line.isEmpty()) break
                        val idx = line.indexOf(':')
                        if (idx > 0) {
                            val k = line.substring(0, idx).trim().lowercase()
                            val v = line.substring(idx + 1).trim()
                            headers[k] = v
                            if (k == "content-length") contentLength = v.toIntOrNull() ?: 0
                        }
                    }
                    if (contentLength > 0) {
                        val buf = CharArray(contentLength)
                        var read = 0
                        while (read < contentLength) {
                            val n = reader.read(buf, read, contentLength - read)
                            if (n <= 0) break
                            read += n
                        }
                    }

                    val method = headers["x-http-method-override"] ?: rawMethod
                    val auth = headers["authorization"] ?: ""
                    val (statusCode, body) = when {
                        path.startsWith("/v1/token") -> 200 to """{"id_token":"fresh-token"}"""
                        path.contains("/trips/trip12345678") -> 200 to """{"fields":{"status":{"stringValue":"back"}}}"""
                        path.contains("/locs/trip12345678") -> {
                            lastMethod.set(method)
                            lastAuth.set(auth)
                            when {
                                method == "DELETE" -> 200 to "{}"
                                patchCount.incrementAndGet() == 1 -> 401 to "{}"
                                auth == "Bearer fresh-token" -> 200 to "{}"
                                else -> 403 to "{}"
                            }
                        }
                        else -> 404 to "{}"
                    }
                    val bytes = body.toByteArray(Charsets.UTF_8)
                    val resp = "HTTP/1.1 $statusCode OK\r\nContent-Type: application/json\r\nContent-Length: ${bytes.size}\r\nConnection: close\r\n\r\n"
                    val out = s.getOutputStream()
                    out.write(resp.toByteArray(Charsets.UTF_8))
                    out.write(bytes)
                    out.flush()
                }
            }
        }
        thread.isDaemon = true
        thread.start()

        try {
            val origin = "http://127.0.0.1:$port"
            val session = TripSession(
                oid = "org12345678",
                tripId = "trip12345678",
                uid = "teacher-uid",
                idToken = "expired-token",
                refreshToken = "refresh-1",
                apiKey = "test-key",
                projectId = "gan-tiyulim-db",
                firestoreOrigin = origin,
                authOrigin = origin,
            )
            val client = FirestoreLocationClient()
            val fix = LocationFix(32.7, 35.44, 10f, 1_750_000_000_000L)

            val res = client.putLocation(session, fix, 1_750_000_001_000L)
            assertTrue(res is LocationWriteResult.Ok)
            assertEquals("fresh-token", (res as LocationWriteResult.Ok).refreshedToken)
            assertEquals("PATCH", lastMethod.get())
            assertEquals("Bearer fresh-token", lastAuth.get())

            assertEquals(TripRemoteStatus.ENDED, client.checkTripStatus(session.copy(idToken = "fresh-token")))

            assertTrue(client.deleteLocation(session.copy(idToken = "fresh-token")))
            assertEquals("DELETE", lastMethod.get())
        } finally {
            running.set(false)
            server.close()
        }
    }

    @Test
    fun parsesOnlyThisTripsTeacherPing() {
        val c = FirestoreLocationClient()
        fun doc(at: String, role: String, trip: String) =
            "{\"fields\":{\"at\":{\"integerValue\":\"$at\"},\"role\":{\"stringValue\":\"$role\"},\"tripId\":{\"stringValue\":\"$trip\"},\"by\":{\"stringValue\":\"קב\\\"ט (kabat)\"}}}"
        assertEquals(ManualPing(1_797_868_986_576L, "קב\"ט (kabat)"), c.parseTeacherPing(doc("1797868986576", "teacher", "trip123"), "trip123"))
        assertEquals(null, c.parseTeacherPing(doc("1797868986576", "manager", "trip123"), "trip123"))
        assertEquals(null, c.parseTeacherPing(doc("1797868986576", "teacher", "other"), "trip123"))
        assertEquals(null, c.parseTeacherPing(doc("0", "teacher", "trip123"), "trip123"))
        assertEquals(null, c.parseTeacherPing("not json", "trip123"))
    }
}
