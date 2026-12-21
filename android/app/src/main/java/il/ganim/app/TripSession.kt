package il.ganim.app

import org.json.JSONObject
import java.net.URI

data class TripSession(
    val oid: String,
    val tripId: String,
    val uid: String,
    val idToken: String,
    val refreshToken: String,
    val apiKey: String,
    val projectId: String,
    val firestoreOrigin: String,
    val authOrigin: String,
    val dest: String = "",
    val grp: String = "",
    val staleGpsArm: StaleGpsArmSpec? = null,
) {
    companion object {
        private val ID_REGEX = Regex("^[a-z0-9]{8,40}$")
        private val PROJECT_REGEX = Regex("^[a-z0-9-]{4,64}$")
        private val LOCAL_HOSTS = setOf("127.0.0.1", "localhost", "10.0.2.2")

        fun fromJson(raw: String, allowLocalhost: Boolean = false): TripSession? {
            val obj = try {
                JSONObject(raw)
            } catch (_: Exception) {
                return null
            }
            val oid = obj.optString("oid", "").trim()
            val tripId = obj.optString("tripId", "").trim()
            val uid = obj.optString("uid", "").trim()
            val idToken = obj.optString("idToken", "").trim()
            val refreshToken = obj.optString("refreshToken", "").trim()
            val apiKey = obj.optString("apiKey", "").trim()
            val projectId = obj.optString("projectId", "").trim()
            val firestoreOrigin = obj.optString("firestoreOrigin", "https://firestore.googleapis.com")
                .trim().trimEnd('/')
            val authOrigin = obj.optString("authOrigin", "https://securetoken.googleapis.com")
                .trim().trimEnd('/')
            val dest = obj.optString("dest", "").trim().take(80)
            val grp = obj.optString("grp", "").trim().take(40)

            if (!ID_REGEX.matches(oid)) return null
            if (!ID_REGEX.matches(tripId)) return null
            if (uid.isEmpty() || uid.length > 128) return null
            if (idToken.isEmpty()) return null
            if (!PROJECT_REGEX.matches(projectId)) return null
            if (!isAllowedFirestoreOrigin(firestoreOrigin, allowLocalhost)) return null
            if (!isAllowedAuthOrigin(authOrigin, allowLocalhost)) return null

            val staleGpsArm = StaleGpsArmSpec.fromJson(obj.optJSONObject("staleGpsArm"), allowLocalhost = allowLocalhost)

            return TripSession(
                oid = oid,
                tripId = tripId,
                uid = uid,
                idToken = idToken,
                refreshToken = refreshToken,
                apiKey = apiKey,
                projectId = projectId,
                firestoreOrigin = firestoreOrigin,
                authOrigin = authOrigin,
                dest = dest,
                grp = grp,
                staleGpsArm = staleGpsArm,
            )
        }

        fun isAllowedFirestoreOrigin(origin: String, allowLocalhost: Boolean): Boolean {
            if (origin == "https://firestore.googleapis.com") return true
            if (!allowLocalhost) return false
            return isLocalHttpOrigin(origin)
        }

        fun isAllowedAuthOrigin(origin: String, allowLocalhost: Boolean): Boolean {
            if (origin == "https://securetoken.googleapis.com") return true
            if (!allowLocalhost) return false
            return isLocalHttpOrigin(origin)
        }

        private fun isLocalHttpOrigin(origin: String): Boolean {
            return try {
                val uri = URI(origin)
                uri.scheme == "http" && uri.host in LOCAL_HOSTS && uri.port in 1..65535
            } catch (_: Exception) {
                false
            }
        }
    }
}
