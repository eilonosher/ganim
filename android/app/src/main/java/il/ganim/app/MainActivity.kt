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
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.util.UUID
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

private const val OFFLINE_PAGE = """<!doctype html><html dir="rtl" lang="he"><meta name="viewport" content="width=device-width,initial-scale=1">
<body style="font-family:sans-serif;text-align:center;padding:48px 24px;background:#fff8ec;color:#33302a">
<div style="font-size:56px">📶</div><h2>אין חיבור לאינטרנט</h2>
<p>בודקים שהאינטרנט או הנתונים הסלולריים פועלים, ואז לוחצים לנסות שוב.</p>
<button onclick="location.href=RETRY_URL" style="font-size:20px;padding:14px 32px;border:0;border-radius:14px;background:#2f7d5b;color:#fff">לנסות שוב</button>
<script>addEventListener('online',function(){location.href=RETRY_URL})</script></body></html>"""

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var pendingStartJson: String? = null
    private var pendingFileCallback: ValueCallback<Array<Uri>>? = null
    private val alertExecutor: ExecutorService = Executors.newSingleThreadExecutor()
    private val alertClient = NtfyDeadmanClient()

    private val imagePickerLauncher = registerForActivityResult(
        ActivityResultContracts.GetContent()
    ) { uri ->
        val cb = pendingFileCallback
        pendingFileCallback = null
        cb?.onReceiveValue(if (uri != null) arrayOf(uri) else null)
    }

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
                try {
                    TripLocationService.start(this, queued)
                } catch (_: Exception) {
                    pushGeoStatus("weak")
                }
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
                if (scheme in setOf("tel", "sms", "smsto", "mailto", "whatsapp")) {
                    openExternal(uri)
                    return true
                }
                val host = uri.host?.lowercase() ?: ""
                if (host == "wa.me" || host == "api.whatsapp.com") {
                    openExternal(uri)
                    return true
                }
                if (OriginGuard.isTrustedAppUrl(uri.toString(), BuildConfig.APP_URL)) {
                    return false
                }
                openExternal(uri)
                return true
            }

            override fun onReceivedError(view: WebView?, request: WebResourceRequest?, error: android.webkit.WebResourceError?) {
                if (request?.isForMainFrame != true) return
                val retry = org.json.JSONObject.quote(request.url?.toString()?.takeIf { OriginGuard.isTrustedAppUrl(it, BuildConfig.APP_URL) } ?: BuildConfig.APP_URL)
                view?.loadDataWithBaseURL(null, OFFLINE_PAGE.replace("RETRY_URL", retry), "text/html", "utf-8", null)
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(
                origin: String?,
                callback: GeolocationPermissions.Callback?,
            ) {
                val trusted = OriginGuard.isTrustedAppUrl(origin, BuildConfig.APP_URL)
                callback?.invoke(origin, trusted && hasLocationPermission(), false)
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?,
            ): Boolean {
                if (filePathCallback == null) return false
                if (!OriginGuard.isTrustedAppUrl(webView?.url, BuildConfig.APP_URL)) {
                    filePathCallback.onReceiveValue(null)
                    return false
                }
                pendingFileCallback?.onReceiveValue(null)
                pendingFileCallback = filePathCallback
                return try {
                    imagePickerLauncher.launch("image/*")
                    true
                } catch (_: Exception) {
                    pendingFileCallback = null
                    filePathCallback.onReceiveValue(null)
                    false
                }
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
        if (!data.isNullOrBlank() && OriginGuard.isTrustedAppUrl(data, BuildConfig.APP_URL)) {
            webView.loadUrl(data)
        }
    }

    override fun onDestroy() {
        pendingFileCallback?.onReceiveValue(null)
        pendingFileCallback = null
        TripLocationService.statusListener = null
        alertExecutor.shutdown()
        super.onDestroy()
    }

    private fun resolveStartUrl(intent: Intent?): String {
        val data = intent?.dataString
        if (!data.isNullOrBlank() && OriginGuard.isTrustedAppUrl(data, BuildConfig.APP_URL)) {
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

    private fun alertDone(callId: String, code: Int) {
        runOnUiThread {
            if (::webView.isInitialized) {
                webView.evaluateJavascript(
                    "window.__ganimAlertDone && window.__ganimAlertDone('$callId', $code);",
                    null,
                )
            }
        }
    }

    private fun runIfTrustedOrigin(block: () -> Unit) {
        runOnUiThread {
            if (OriginGuard.isTrustedAppUrl(webView.url, BuildConfig.APP_URL)) {
                block()
            }
        }
    }

    inner class GanimBridge {
        @JavascriptInterface
        fun startTrip(sessionJson: String) {
            runIfTrustedOrigin {
                val allowLocal = BuildConfig.DEBUG && OriginGuard.isLocalOrigin(BuildConfig.APP_URL)
                val parsed = TripSession.fromJson(sessionJson, allowLocalhost = allowLocal)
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
                    try {
                        TripLocationService.start(this@MainActivity, sessionJson)
                    } catch (_: Exception) {
                        pushGeoStatus("weak")
                    }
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
        fun saveFile(name: String, mime: String, content: String) {
            runIfTrustedOrigin {
                val safeName = name.replace(Regex("[^a-zA-Z0-9._-]"), "_")
                    .trimStart('.')
                    .ifBlank { "export.txt" }
                val allowedMimes = setOf("text/csv", "text/calendar", "text/plain", "application/json")
                val rawMime = mime.substringBefore(';').trim().lowercase()
                val cleanMime = if (rawMime in allowedMimes) rawMime else "text/plain"
                try {
                    val dir = File(File(cacheDir, "exports"), UUID.randomUUID().toString()).apply { mkdirs() }
                    val file = File(dir, safeName)
                    if (file.canonicalFile.parentFile != dir.canonicalFile) return@runIfTrustedOrigin
                    file.writeText(content, Charsets.UTF_8)
                    val uri = FileProvider.getUriForFile(this@MainActivity, "${packageName}.fileprovider", file)
                    val viewIntent = Intent(Intent.ACTION_VIEW).apply {
                        setDataAndType(uri, cleanMime)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    try {
                        startActivity(viewIntent)
                    } catch (_: Exception) {
                        val shareIntent = Intent(Intent.ACTION_SEND).apply {
                            type = cleanMime
                            putExtra(Intent.EXTRA_STREAM, uri)
                            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        }
                        startActivity(Intent.createChooser(shareIntent, safeName))
                    }
                } catch (_: Exception) {
                }
            }
        }

        @JavascriptInterface
        fun sendAlert(callId: String, alertJson: String) {
            if (!NativeAlert.isCallId(callId)) return
            runIfTrustedOrigin {
                val alert = NativeAlert.fromJson(alertJson, BuildConfig.APP_URL)
                if (alert == null) {
                    alertDone(callId, 400)
                    return@runIfTrustedOrigin
                }
                try {
                    alertExecutor.execute {
                        alertDone(callId, alertClient.send(alert.method(), alert.url(), alert.body))
                    }
                } catch (_: Exception) {
                    alertDone(callId, -1)
                }
            }
        }

        @JavascriptInterface
        fun getStatus(): String = TripLocationService.currentStatus

        @JavascriptInterface
        fun isTracking(): Boolean = TripLocationService.isRunning
    }
}
