package com.flow.flow_mobile

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

/**
 * The Dart side of push (PushService) talks to this activity over one
 * MethodChannel: status, the notification permission, the FCM token, and
 * the payload of the tap that cold-started the app.
 *
 * Firebase is optional at build time. Without google-services.json the
 * google-services Gradle plugin is not applied, FirebaseApp has no default
 * options, and every call here answers "not configured" instead of
 * throwing — the app runs exactly as before, and push turns live the day
 * the file is added and the app rebuilt.
 */
class MainActivity : FlutterActivity() {

    private var pendingPermissionResult: MethodChannel.Result? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        FlowFirebaseMessagingService.ensureChannel(this)
        val channel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, FlowPush.CHANNEL)
        FlowPush.methodChannel = channel
        channel.setMethodCallHandler { call, result ->
            when (call.method) {
                "getStatus" -> result.success(
                    mapOf(
                        "configured" to firebaseConfigured(),
                        "permissionGranted" to permissionGranted(),
                    ),
                )
                "requestPermission" -> requestPermission(result)
                "getToken" -> token(result)
                "takeInitialPayload" -> result.success(FlowPush.takePendingPayload(this))
                else -> result.notImplemented()
            }
        }
        // Opening an outside link: wa.me only for WhatsApp (#63), and
        // https only for the identity-provider sign-in (#58) — never an
        // arbitrary URL a payload could smuggle in. Plain http is
        // accepted only on loopback/emulator hosts, for a local test
        // provider; the Dart side applies the same rule.
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "com.flow.flow_mobile/links")
            .setMethodCallHandler { call, result ->
                if (call.method != "openUrl" && call.method != "openAuthUrl") {
                    result.notImplemented()
                    return@setMethodCallHandler
                }
                val url = call.argument<String>("url") ?: ""
                val uri = try { Uri.parse(url) } catch (_: Exception) { null }
                val loopback = uri?.host in setOf("localhost", "127.0.0.1", "10.0.2.2")
                val allowed = uri != null && when (call.method) {
                    "openUrl" -> uri.scheme == "https" && uri.host == "wa.me"
                    else -> uri.scheme == "https" || (uri.scheme == "http" && loopback)
                }
                if (!allowed) {
                    result.success(false)
                    return@setMethodCallHandler
                }
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, uri))
                    result.success(true)
                } catch (_: Exception) {
                    result.success(false)
                }
            }
        FlowBiometric.register(
            this,
            MethodChannel(flutterEngine.dartExecutor.binaryMessenger, FlowBiometric.CHANNEL),
        )
        // The tap that cold-started us: park it until Dart asks, after
        // sign-in, so it is never routed into a signed-out shell.
        consumeIntentPayload()
    }

    override fun cleanUpFlutterEngine(flutterEngine: FlutterEngine) {
        FlowPush.methodChannel = null
        super.cleanUpFlutterEngine(flutterEngine)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        consumeIntentPayload()
    }

    /** Routes a tap payload once; the extras are cleared so a recreated
     * activity does not route the same tap twice. */
    private fun consumeIntentPayload() {
        val payload = FlowPush.payloadFromIntent(intent) ?: return
        intent.removeExtra(FlowPush.EXTRA_PAYLOAD)
        for (key in payload.keys) intent.removeExtra(key)
        FlowPush.deliverTap(this, payload)
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray,
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != PERMISSION_REQUEST) return
        val granted = grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED
        pendingPermissionResult?.success(granted)
        pendingPermissionResult = null
    }

    /** True only when Firebase initialised from google-services.json. */
    private fun firebaseConfigured(): Boolean = try {
        FirebaseApp.getApps(this).isNotEmpty() || FirebaseApp.initializeApp(this) != null
    } catch (_: Exception) {
        false
    }

    private fun permissionGranted(): Boolean =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED

    private fun requestPermission(result: MethodChannel.Result) {
        if (permissionGranted()) {
            result.success(true)
            return
        }
        // One outstanding ask at a time; a second caller hears the same
        // answer as the first when the system dialog resolves.
        val previous = pendingPermissionResult
        pendingPermissionResult = object : MethodChannel.Result {
            override fun success(value: Any?) {
                previous?.success(value)
                result.success(value)
            }

            override fun error(code: String, message: String?, details: Any?) {
                previous?.error(code, message, details)
                result.error(code, message, details)
            }

            override fun notImplemented() {
                previous?.notImplemented()
                result.notImplemented()
            }
        }
        requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), PERMISSION_REQUEST)
    }

    private fun token(result: MethodChannel.Result) {
        if (!firebaseConfigured()) {
            result.success(null)
            return
        }
        try {
            FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
                val token = if (task.isSuccessful) task.result else null
                if (!token.isNullOrEmpty()) {
                    FlowPush.storeToken(applicationContext, token)
                    result.success(token)
                } else {
                    // Play services unreachable and friends: the last known
                    // token, if any, is still this device's address.
                    result.success(FlowPush.storedToken(applicationContext))
                }
            }
        } catch (_: Exception) {
            result.success(FlowPush.storedToken(applicationContext))
        }
    }

    private companion object {
        const val PERMISSION_REQUEST = 4107
    }
}
