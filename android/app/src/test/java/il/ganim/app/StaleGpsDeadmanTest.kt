package il.ganim.app

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.OutputStreamWriter
import java.net.InetAddress
import java.net.ServerSocket
import java.util.Collections

class StaleGpsDeadmanTest {

    data class RecordedReq(val method: String, val path: String, val body: String)

    private fun readHttpLine(input: BufferedInputStream): String? {
        val out = ByteArrayOutputStream()
        var prev = -1
        while (true) {
            val b = input.read()
            if (b == -1) return if (out.size() == 0) null else out.toString(Charsets.UTF_8.name())
            if (b == '\n'.code) {
                val bytes = out.toByteArray()
                val len = if (prev == '\r'.code && bytes.isNotEmpty()) bytes.size - 1 else bytes.size
                return String(bytes, 0, len, Charsets.UTF_8)
            }
            out.write(b)
            prev = b
        }
    }

    private fun startMockNtfyServer(
        recorded: MutableList<RecordedReq>,
        statusProvider: (RecordedReq) -> Int = { 200 },
    ): Pair<ServerSocket, Thread> {
        val server = ServerSocket(0, 50, InetAddress.getByName("127.0.0.1"))
        val t = Thread {
            while (!server.isClosed) {
                val sock = try {
                    server.accept()
                } catch (_: Exception) {
                    break
                }
                try {
                    val input = BufferedInputStream(sock.getInputStream())
                    val reqLine = readHttpLine(input) ?: continue
                    val parts = reqLine.split(" ")
                    val method = parts.getOrElse(0) { "" }
                    val path = parts.getOrElse(1) { "" }
                    var contentLen = 0
                    while (true) {
                        val h = readHttpLine(input) ?: break
                        if (h.isEmpty()) break
                        if (h.lowercase().startsWith("content-length:")) {
                            contentLen = h.substringAfter(":").trim().toIntOrNull() ?: 0
                        }
                    }
                    val buf = ByteArray(contentLen)
                    var read = 0
                    while (read < contentLen) {
                        val n = input.read(buf, read, contentLen - read)
                        if (n <= 0) break
                        read += n
                    }
                    val req = RecordedReq(method, path, String(buf, 0, read, Charsets.UTF_8))
                    recorded.add(req)
                    val code = statusProvider(req)
                    val writer = OutputStreamWriter(sock.getOutputStream(), Charsets.UTF_8)
                    writer.write("HTTP/1.1 $code OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\n{}")
                    writer.flush()
                } finally {
                    sock.close()
                }
            }
        }
        t.isDaemon = true
        t.start()
        return server to t
    }

    private fun sampleSpecJson(ntfyBase: String, refAt: Long, throttleMs: Long = 150_000L): JSONObject {
        val dels = JSONArray()
            .put(JSONObject().put("tp", "ganim-t1").put("sid", "org1-gps-trip1-s0").put("del", 1))
            .put(JSONObject().put("tp", "ganim-mgr").put("sid", "org1-gps-trip1-s1").put("del", 1))
        val posts = JSONArray()
            .put(
                JSONObject()
                    .put("tp", "ganim-t1")
                    .put("sid", "org1-gps-trip1-s0")
                    .put("channels", JSONArray().put("ntfy").put("browser"))
                    .put("at", refAt + 750_000L) // 10m + 2.5m pad
                    .put("title", "לא מתקבל מיקום")
                    .put("message", "נא לפתוח את האפליקציה"),
            )
            .put(
                JSONObject()
                    .put("tp", "ganim-mgr")
                    .put("sid", "org1-gps-trip1-s1")
                    .put("channels", JSONArray().put("ntfy"))
                    .put("at", refAt + 1_050_000L) // 15m + 2.5m pad
                    .put("title", "מיקום לא מתעדכן")
                    .put("message", "כיתת חצב לא שלחה מיקום"),
            )
            .put(
                JSONObject()
                    .put("tp", "ganim-browser-only")
                    .put("sid", "org1-gps-trip1-s2")
                    .put("channels", JSONArray().put("browser"))
                    .put("at", refAt + 1_200_000L)
                    .put("title", "Browser only")
                    .put("message", "Should not post to ntfy"),
            )
        return JSONObject()
            .put("ntfyBase", ntfyBase)
            .put("throttleMs", throttleMs)
            .put("refAt", refAt)
            .put("click", "https://ganim-app.web.app/")
            .put("dels", dels)
            .put("posts", posts)
    }

    @Test
    fun parsesSpecAndRejectsUntrustedNtfyBaseInProduction() {
        val refAt = 1_700_000_000_000L
        val prodSpec = StaleGpsArmSpec.fromJson(sampleSpecJson("https://ntfy.sh/", refAt), allowLocalhost = false)
        assertNotNull(prodSpec)
        assertEquals("https://ntfy.sh/", prodSpec!!.ntfyBase)
        assertEquals(150_000L, prodSpec.throttleMs)
        assertEquals(2, prodSpec.dels.size)
        // Browser-only step is filtered out
        assertEquals(2, prodSpec.posts.size)
        assertEquals(750_000L, prodSpec.posts[0].offsetMs)
        assertEquals(1_050_000L, prodSpec.posts[1].offsetMs)

        // Untrusted host rejected even when allowLocalhost=true
        assertNull(StaleGpsArmSpec.fromJson(sampleSpecJson("https://evil.example.com/", refAt), allowLocalhost = true))
        // Localhost rejected when allowLocalhost=false
        assertNull(StaleGpsArmSpec.fromJson(sampleSpecJson("http://127.0.0.1:9999/", refAt), allowLocalhost = false))
    }

    @Test
    fun rearmsWithThrottleDeletesThenPostsWithRelativeDelayAndCancelsWithDeletesOnly() {
        val recorded = Collections.synchronizedList(mutableListOf<RecordedReq>())
        val (server, thread) = startMockNtfyServer(recorded)
        try {
            val base = "http://127.0.0.1:${server.localPort}/"
            val t0 = 1_800_000_000_000L
            val spec = StaleGpsArmSpec.fromJson(sampleSpecJson(base, t0, throttleMs = 150_000L), allowLocalhost = true)!!
            val rearmer = StaleGpsRearmer(NtfyDeadmanClient())

            // 1) Initial arm at t0 -> DELETE x2 then POST x2
            assertTrue(rearmer.rearmIfDue(spec, locAtMs = t0, nowMs = t0, force = true))
            assertEquals(4, recorded.size)
            assertEquals("DELETE", recorded[0].method)
            assertEquals("/ganim-t1/org1-gps-trip1-s0", recorded[0].path)
            assertEquals("DELETE", recorded[1].method)
            assertEquals("/ganim-mgr/org1-gps-trip1-s1", recorded[1].path)
            assertEquals("POST", recorded[2].method)
            assertEquals("/", recorded[2].path)
            val post0 = JSONObject(recorded[2].body)
            assertEquals("ganim-t1", post0.getString("topic"))
            assertEquals("org1-gps-trip1-s0", post0.getString("sequence_id"))
            assertEquals(((t0 + 750_000L) / 1000L).toString(), post0.getString("delay"))
            assertEquals(5, post0.getInt("priority"))

            val post1 = JSONObject(recorded[3].body)
            assertEquals("ganim-mgr", post1.getString("topic"))
            assertEquals(((t0 + 1_050_000L) / 1000L).toString(), post1.getString("delay"))

            // 2) Location write at t0 + 60s (< 150s throttle) -> throttled, no HTTP calls
            recorded.clear()
            assertFalse(rearmer.rearmIfDue(spec, locAtMs = t0 + 60_000L, nowMs = t0 + 60_000L))
            assertEquals(0, recorded.size)

            // 3) Location write at t0 + 150s (>= 150s throttle) -> DELETE x2 then POST x2 with shifted delay
            val loc2 = t0 + 150_000L
            assertTrue(rearmer.rearmIfDue(spec, locAtMs = loc2, nowMs = loc2))
            assertEquals(4, recorded.size)
            assertEquals("DELETE", recorded[0].method)
            assertEquals("DELETE", recorded[1].method)
            assertEquals("POST", recorded[2].method)
            assertEquals("POST", recorded[3].method)
            val shifted0 = JSONObject(recorded[2].body)
            val shifted1 = JSONObject(recorded[3].body)
            assertEquals(((loc2 + 750_000L) / 1000L).toString(), shifted0.getString("delay"))
            assertEquals(((loc2 + 1_050_000L) / 1000L).toString(), shifted1.getString("delay"))

            // 3b) Stuck fix (GPS lost, heartbeat keeps writing same loc2 even after throttle & past due) -> must NOT re-arm or spam
            recorded.clear()
            assertFalse(rearmer.rearmIfDue(spec, locAtMs = loc2, nowMs = loc2 + 300_000L))
            assertFalse(rearmer.rearmIfDue(spec, locAtMs = loc2, nowMs = loc2 + 1_200_000L))
            assertEquals(0, recorded.size)

            // 4) Return/cancel -> ONLY DELETEs, zero POSTs
            recorded.clear()
            assertTrue(rearmer.cancel(spec))
            assertEquals(2, recorded.size)
            assertTrue(recorded.all { it.method == "DELETE" })
            assertEquals("/ganim-t1/org1-gps-trip1-s0", recorded[0].path)
            assertEquals("/ganim-mgr/org1-gps-trip1-s1", recorded[1].path)
            assertEquals(0L, rearmer.lastRearmAtMs)
        } finally {
            server.close()
            thread.interrupt()
        }
    }

    @Test
    fun tripSessionParsesEmbeddedStaleGpsArmSpec() {
        val refAt = 1_800_000_000_000L
        val sessionJson = JSONObject()
            .put("oid", "org12345678")
            .put("tripId", "trip12345678")
            .put("uid", "teacher-uid-1")
            .put("idToken", "fake-token")
            .put("refreshToken", "fake-refresh")
            .put("apiKey", "fake-key")
            .put("projectId", "gan-tiyulim-db")
            .put("staleGpsArm", sampleSpecJson("https://ntfy.sh/", refAt))
            .toString()

        val parsed = TripSession.fromJson(sessionJson, allowLocalhost = false)
        assertNotNull(parsed)
        assertNotNull(parsed!!.staleGpsArm)
        assertEquals(2, parsed.staleGpsArm!!.dels.size)
        assertEquals(2, parsed.staleGpsArm!!.posts.size)
    }

    @Test
    fun relayBaseIsAcceptedOnlyForTheGanimAlertsWorker() {
        assertEquals("https://ganim-alerts.ganim-il.workers.dev/", StaleGpsArmSpec.normalizeAndValidateBase("https://ganim-alerts.ganim-il.workers.dev/", false))
        assertEquals(null, StaleGpsArmSpec.normalizeAndValidateBase("https://ganim-alerts.evil.workers.dev/", false))
        assertEquals(null, StaleGpsArmSpec.normalizeAndValidateBase("https://evil.abc.workers.dev/", false))
        assertEquals(null, StaleGpsArmSpec.normalizeAndValidateBase("http://ganim-alerts.ganim-il.workers.dev/", false))
        assertEquals(null, StaleGpsArmSpec.normalizeAndValidateBase("https://ganim-alerts.ganim-il.workers.dev.evil.com/", false))
    }

    @Test
    fun untrustedClickUrlsAreStrippedFromArmSpec() {
        val refAt = 1_700_000_000_000L
        val badClick = sampleSpecJson("https://ganim-alerts.ganim-il.workers.dev/", refAt).put("click", "https://evil.example/phish")
        val spec1 = StaleGpsArmSpec.fromJson(badClick, allowLocalhost = false)
        assertNotNull(spec1)
        assertEquals("", spec1!!.click)

        val jsClick = sampleSpecJson("https://ganim-alerts.ganim-il.workers.dev/", refAt).put("click", "javascript:alert(1)")
        val spec2 = StaleGpsArmSpec.fromJson(jsClick, allowLocalhost = false)
        assertNotNull(spec2)
        assertEquals("", spec2!!.click)
    }
}
