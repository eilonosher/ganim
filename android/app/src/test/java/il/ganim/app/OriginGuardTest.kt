package il.ganim.app

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class OriginGuardTest {

    @Test
    fun allowsConfiguredOriginAndRejectsOthers() {
        val appUrl = "https://ganim-app.web.app"
        assertTrue(OriginGuard.isTrustedAppUrl("https://ganim-app.web.app/", appUrl, allowLocalhost = false))
        assertTrue(OriginGuard.isTrustedAppUrl("https://ganim-app.web.app/#j=abc12345.xyz12345", appUrl, allowLocalhost = false))
        assertFalse(OriginGuard.isTrustedAppUrl("https://evil.com/#j=abc", appUrl, allowLocalhost = true))
        assertFalse(OriginGuard.isTrustedAppUrl("http://ganim-app.web.app/", appUrl, allowLocalhost = false))
        assertFalse(OriginGuard.isTrustedAppUrl("http://127.0.0.1:8080/", appUrl, allowLocalhost = false))
        assertTrue(OriginGuard.isTrustedAppUrl("http://127.0.0.1:8080/", appUrl, allowLocalhost = true))
    }
}
