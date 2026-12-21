package il.ganim.app

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class NativeAlertTest {
    private val app = "https://ganim-app-dev.web.app"
    private val now = 1_800_000_000_000L

    private fun post(extra: String = "") =
        """{"tp":"gandevm","sid":"s1","title":"t","message":"m","click":"$app/"$extra}"""

    @Test
    fun postBuildsNtfyBody() {
        val a = NativeAlert.fromJson(post(""","delay":${now / 1000 + 600}"""), app, now)!!
        assertFalse(a.del)
        assertEquals("POST", a.method())
        assertEquals("https://ntfy.sh/", a.url())
        val b = JSONObject(a.body!!)
        assertEquals("gandevm", b.getString("topic"))
        assertEquals("s1", b.getString("sequence_id"))
        assertEquals("$app/", b.getString("click"))
        assertEquals(5, b.getInt("priority"))
        assertEquals((now / 1000 + 600).toString(), b.getString("delay"))
    }

    @Test
    fun deleteTargetsSequence() {
        val a = NativeAlert.fromJson("""{"del":true,"tp":"gandevm","sid":"s1"}""", app, now)!!
        assertEquals("DELETE", a.method())
        assertEquals("https://ntfy.sh/gandevm/s1", a.url())
        assertNull(a.body)
    }

    @Test
    fun foreignClickIsDropped() {
        val a = NativeAlert.fromJson("""{"tp":"gandevm","sid":"s1","message":"m","click":"https://evil.example/"}""", app, now)!!
        assertFalse(JSONObject(a.body!!).has("click"))
    }

    @Test
    fun noDelayMeansNow() {
        assertFalse(JSONObject(NativeAlert.fromJson(post(), app, now)!!.body!!).has("delay"))
    }

    @Test
    fun soonDelayIsPushedToFifteenSeconds() {
        val a = NativeAlert.fromJson(post(""","delay":${now / 1000 - 5}"""), app, now)!!
        assertEquals((now / 1000 + 15).toString(), JSONObject(a.body!!).getString("delay"))
    }

    @Test
    fun rejectsBadInput() {
        assertNull(NativeAlert.fromJson(null, app, now))
        assertNull(NativeAlert.fromJson("not json", app, now))
        assertNull(NativeAlert.fromJson("""{"tp":"a/b","sid":"s1","message":"m"}""", app, now))
        assertNull(NativeAlert.fromJson("""{"tp":"gandevm","sid":"","message":"m"}""", app, now))
        assertNull(NativeAlert.fromJson("""{"tp":"gandevm","sid":"s1","message":"  "}""", app, now))
        assertNull(NativeAlert.fromJson(post(""","delay":${now / 1000 + NativeAlert.MAX_DELAY_SEC + 60}"""), app, now))
        assertNull(NativeAlert.fromJson(post(""","delay":${now / 1000 - 3600}"""), app, now))
    }

    @Test
    fun capsLengths() {
        val long = "x".repeat(5000)
        val b = JSONObject(NativeAlert.fromJson("""{"tp":"gandevm","sid":"s1","title":"$long","message":"$long"}""", app, now)!!.body!!)
        assertEquals(200, b.getString("title").length)
        assertEquals(1000, b.getString("message").length)
    }

    @Test
    fun callIds() {
        assertTrue(NativeAlert.isCallId("a1b2_c-3"))
        assertFalse(NativeAlert.isCallId("x');alert(1);//"))
        assertFalse(NativeAlert.isCallId(""))
        assertFalse(NativeAlert.isCallId(null))
        assertNotNull(NativeAlert.fromJson(post(), app, now))
    }
}
