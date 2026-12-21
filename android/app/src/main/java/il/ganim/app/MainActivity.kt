package il.ganim.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var pendingStartJson: String? = null

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        val locGranted = grants[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            grants[Manifest.permission.ACCESS_COARSE_LOCATION] == true ||
            hasLocationPermission()
        val queued = pendingStartJson
        pendingStartJson = null
        if (locGranted) {
            if (queued != null) {
                TripLocationService.start(this, queued)
            }
        } else {
            pushGeoStatus("off")
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this)
        setContentView(webView)

        val settings: WebSettings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.setGeolocationEnabled(true)
        settings.mediaPlaybackRequiresUserGesture = false
        settings.cacheMode = WebSettings.LOAD_DEFAULT
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true)

        webView.addJavascriptInterface(GanimBridge(), "GanimAndroid")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val uri = request?.url ?: return false
                val scheme = uri.scheme?.lowercase() ?: return false
                if (scheme in setOf("tel", "sms", "smsto", "mailto", "whatsapp", "intent")) {
                    openExternal(uri)
                    return true
                }
                val host = uri.host?.lowercase() ?: ""
                if (host == "wa.me" || host == "api.whatsapp.com") {
                    openExternal(uri)
                    return true
                }
                if (OriginGuard.isTrustedAppUrl(uri.toString(), BuildConfig.APP_URL, BuildConfig.DEBUG)) {
                    return false
                }
                openExternal(uri)
                return true
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(
                origin: String?,
                callback: GeolocationPermissions.Callback?,
            ) {
                val trusted = OriginGuard.isTrustedAppUrl(origin, BuildConfig.APP_URL, BuildConfig.DEBUG)
                callback?.invoke(origin, trusted && hasLocationPermission(), false)
            }
        }

        TripLocationService.statusListener = { st -> pushGeoStatus(st) }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        val initialUrl = resolveStartUrl(intent)
        webView.loadUrl(initialUrl)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val data = intent.dataString
        if (!data.isNullOrBlank() && OriginGuard.isTrustedAppUrl(data, BuildConfig.APP_URL, BuildConfig.DEBUG)) {
            webView.loadUrl(data)
        }
    }

    override fun onDestroy() {
        TripLocationService.statusListener = null
        super.onDestroy()
    }

    private fun resolveStartUrl(intent: Intent?): String {
        val data = intent?.dataString
        if (!data.isNullOrBlank() && OriginGuard.isTrustedAppUrl(data, BuildConfig.APP_URL, BuildConfig.DEBUG)) {
            return data
        }
        return BuildConfig.APP_URL
    }

    private fun openExternal(uri: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        } catch (_: Exception) {
        }
    }

    private fun hasLocationPermission(): Boolean {
        val fine = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        val coarse = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
        return fine || coarse
    }

    private fun neededPermissions(): Array<String> {
        val list = mutableListOf<String>()
        if (!hasLocationPermission()) {
            list.add(Manifest.permission.ACCESS_FINE_LOCATION)
            list.add(Manifest.permission.ACCESS_COARSE_LOCATION)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val notifGranted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS,
            ) == PackageManager.PERMISSION_GRANTED
            if (!notifGranted) {
                list.add(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
        return list.toTypedArray()
    }

    private fun pushGeoStatus(status: String) {
        val safe = status.filter { it in 'a'..'z' }
        runOnUiThread {
            if (::webView.isInitialized) {
                webView.evaluateJavascript(
                    "window.__ganimAndroidGeo && window.__ganimAndroidGeo('$safe');",
                    null,
                )
            }
        }
    }

    private fun runIfTrustedOrigin(block: () -> Unit) {
        runOnUiThread {
            if (OriginGuard.isTrustedAppUrl(webView.url, BuildConfig.APP_URL, BuildConfig.DEBUG)) {
                block()
            }
        }
    }

    inner class GanimBridge {
        @JavascriptInterface
        fun startTrip(sessionJson: String) {
            runIfTrustedOrigin {
                val parsed = TripSession.fromJson(sessionJson, allowLocalhost = BuildConfig.DEBUG)
                if (parsed == null) {
                    pushGeoStatus("none")
                    return@runIfTrustedOrigin
                }
                if (hasLocationPermission()) {
                    // Also request POST_NOTIFICATIONS on Android 13+ if not yet granted, without blocking location start.
                    val missing = neededPermissions()
                    if (missing.isNotEmpty()) {
                        permissionLauncher.launch(missing)
                    }
                    TripLocationService.start(this@MainActivity, sessionJson)
                } else {
                    pendingStartJson = sessionJson
                    permissionLauncher.launch(neededPermissions())
                }
            }
        }

        @JavascriptInterface
        fun stopTrip(payloadJson: String) {
            runIfTrustedOrigin {
                pendingStartJson = null
                val drop = try {
                    JSONObject(payloadJson).optBoolean("drop", true)
                } catch (_: Exception) {
                    true
                }
                TripLocationService.stop(this@MainActivity, dropLoc = drop)
            }
        }

        @JavascriptInterface
        fun updateAuth(sessionJson: String) {
            runIfTrustedOrigin {
                TripLocationService.updateAuth(this@MainActivity, sessionJson)
            }
        }

        @JavascriptInterface
        fun requestPermissions() {
            runIfTrustedOrigin {
                val missing = neededPermissions()
                if (missing.isNotEmpty()) {
                    permissionLauncher.launch(missing)
                }
            }
        }

        @JavascriptInterface
        fun getStatus(): String = TripLocationService.currentStatus

        @JavascriptInterface
        fun isTracking(): Boolean = TripLocationService.isRunning
    }
}
