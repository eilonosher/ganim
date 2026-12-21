package il.ganim.app

import java.net.URI

object OriginGuard {
    private val LOCAL_HOSTS = setOf("127.0.0.1", "localhost", "10.0.2.2")

    fun isTrustedAppUrl(url: String?, configuredAppUrl: String, allowLocalhost: Boolean): Boolean {
        if (url.isNullOrBlank()) return false
        return try {
            val candidate = URI(url)
            val configured = URI(configuredAppUrl)
            if (sameOrigin(candidate, configured)) return true
            if (allowLocalhost && candidate.scheme == "http" && candidate.host in LOCAL_HOSTS) return true
            false
        } catch (_: Exception) {
            false
        }
    }

    private fun sameOrigin(a: URI, b: URI): Boolean {
        val aScheme = a.scheme?.lowercase() ?: return false
        val bScheme = b.scheme?.lowercase() ?: return false
        val aHost = a.host?.lowercase() ?: return false
        val bHost = b.host?.lowercase() ?: return false
        if (aScheme != bScheme || aHost != bHost) return false
        return effectivePort(aScheme, a.port) == effectivePort(bScheme, b.port)
    }

    private fun effectivePort(scheme: String, port: Int): Int {
        if (port > 0) return port
        return if (scheme == "https") 443 else 80
    }
}
