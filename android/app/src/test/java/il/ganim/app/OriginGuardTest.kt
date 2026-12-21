package il.ganim.app

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class OriginGuardTest {

    @Test
    fun allowsOnlyConfiguredOrigin() {
        val prodUrl = "https://ganim-app.web.app"
        assertTrue(OriginGuard.isTrustedAppUrl("https://ganim-app.web.app/", prodUrl))
        assertTrue(OriginGuard.isTrustedAppUrl("https://ganim-app.web.app/#j=abc12345.xyz12345", prodUrl))
        assertFalse(OriginGuard.isTrustedAppUrl("https://evil.com/#j=abc", prodUrl))
        assertFalse(OriginGuard.isTrustedAppUrl("http://ganim-app.web.app/", prodUrl))
        // Loopback is rejected when the APK targets production
        assertFalse(OriginGuard.isTrustedAppUrl("http://127.0.0.1:8080/", prodUrl))
        assertFalse(OriginGuard.isLocalOrigin(prodUrl))

        // Loopback is trusted only for the exact configured local origin
        val localUrl = "http://127.0.0.1:8080"
        assertTrue(OriginGuard.isTrustedAppUrl("http://127.0.0.1:8080/", localUrl))
        assertFalse(OriginGuard.isTrustedAppUrl("http://127.0.0.1:9999/", localUrl))
        assertTrue(OriginGuard.isLocalOrigin(localUrl))
    }
}
