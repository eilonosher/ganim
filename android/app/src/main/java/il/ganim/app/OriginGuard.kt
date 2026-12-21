package il.ganim.app

import java.net.URI

object OriginGuard {
    private val LOCAL_HOSTS = setOf("127.0.0.1", "localhost", "10.0.2.2")

    fun isTrustedAppUrl(url: String?, configuredAppUrl: String): Boolean {
        if (url.isNullOrBlank()) return false
        return try {
            val candidate = URI(url)
            val configured = URI(configuredAppUrl)
            sameOrigin(candidate, configured)
        } catch (_: Exception) {
            false
        }
    }

    fun isLocalOrigin(url: String?): Boolean {
        if (url.isNullOrBlank()) return false
        return try {
            val uri = URI(url)
            uri.scheme?.lowercase() == "http" && uri.host?.lowercase() in LOCAL_HOSTS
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
