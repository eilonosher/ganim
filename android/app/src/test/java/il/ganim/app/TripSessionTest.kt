package il.ganim.app

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class TripSessionTest {

    private fun baseJson() = JSONObject()
        .put("oid", "org12345678")
        .put("tripId", "trip12345678")
        .put("uid", "user-uid-1")
        .put("idToken", "tok-abc")
        .put("refreshToken", "ref-xyz")
        .put("apiKey", "AIzaTestKey")
        .put("projectId", "gan-tiyulim-db")
        .put("firestoreOrigin", "https://firestore.googleapis.com")
        .put("authOrigin", "https://securetoken.googleapis.com")

    @Test
    fun parsesValidProductionSession() {
        val s = TripSession.fromJson(baseJson().toString(), allowLocalhost = false)
        assertNotNull(s)
        assertEquals("org12345678", s!!.oid)
        assertEquals("trip12345678", s.tripId)
        assertEquals("user-uid-1", s.uid)
    }

    @Test
    fun rejectsPathTraversalOrInvalidIds() {
        val badOid = baseJson().put("oid", "../otherorg").toString()
        assertNull(TripSession.fromJson(badOid, allowLocalhost = true))

        val badTrip = baseJson().put("tripId", "BAD_UPPER").toString()
        assertNull(TripSession.fromJson(badTrip, allowLocalhost = true))

        val shortId = baseJson().put("tripId", "abc").toString()
        assertNull(TripSession.fromJson(shortId, allowLocalhost = true))
    }

    @Test
    fun rejectsUntrustedOriginsAlwaysAndLocalhostInRelease() {
        val evil = baseJson().put("firestoreOrigin", "https://evil.example.com").toString()
        assertNull(TripSession.fromJson(evil, allowLocalhost = true))
        assertNull(TripSession.fromJson(evil, allowLocalhost = false))

        val local = baseJson()
            .put("firestoreOrigin", "http://127.0.0.1:8085")
            .put("authOrigin", "http://127.0.0.1:9099/securetoken.googleapis.com")
            .toString()
        assertNull(TripSession.fromJson(local, allowLocalhost = false))
        assertNotNull(TripSession.fromJson(local, allowLocalhost = true))
    }
}
