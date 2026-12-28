package com.flow.flow_mobile

import android.content.Context
import android.content.Intent
import android.os.Bundle
import io.flutter.plugin.common.MethodChannel
import org.json.JSONObject

/**
 * The shared half of outside-app push: the channel Dart listens on, the
 * notification channel id, and the small store that carries a token refresh
 * or a notification tap across the moments when no Flutter engine is alive
 * to hear about it.
 *
 * Nothing here needs Firebase to be configured. Without
 * google-services.json the messaging service simply never fires, the token
 * stays absent, and Dart reports push as not configured.
 */
object FlowPush {
    const val CHANNEL = "com.flow.flow_mobile/push"
    const val NOTIFICATION_CHANNEL_ID = "flow_notifications"
    const val EXTRA_PAYLOAD = "flow_push_payload"

    private const val PREFS = "flow_push"
    private const val KEY_TOKEN = "fcm_token"
    private const val KEY_PENDING_PAYLOAD = "pending_payload"

    /** Set by MainActivity while its engine is alive; cleared with it. */
    @Volatile
    var methodChannel: MethodChannel? = null

    fun storeToken(context: Context, token: String) {
        prefs(context).edit().putString(KEY_TOKEN, token).apply()
        // If Dart is listening it re-registers at once; if not, the stored
        // token is what getToken answers with on the next sign-in.
        methodChannel?.invokeMethod("onToken", token)
    }

    fun storedToken(context: Context): String? =
        prefs(context).getString(KEY_TOKEN, null)?.takeIf { it.isNotEmpty() }

    /**
     * A notification tap: hand the payload to Dart when it can hear, else
     * park it for takeInitialPayload after sign-in.
     */
    fun deliverTap(context: Context, payload: Map<String, String>) {
        val channel = methodChannel
        if (channel == null) {
            storePendingPayload(context, payload)
            return
        }
        channel.invokeMethod(
            "onNotificationTap",
            payload,
            object : MethodChannel.Result {
                override fun success(result: Any?) = Unit

                override fun error(code: String, message: String?, details: Any?) {
                    storePendingPayload(context, payload)
                }

                override fun notImplemented() {
                    storePendingPayload(context, payload)
                }
            },
        )
    }

    fun takePendingPayload(context: Context): Map<String, String>? {
        val raw = prefs(context).getString(KEY_PENDING_PAYLOAD, null) ?: return null
        prefs(context).edit().remove(KEY_PENDING_PAYLOAD).apply()
        return decodePayload(raw)
    }

    private fun storePendingPayload(context: Context, payload: Map<String, String>) {
        prefs(context).edit()
            .putString(KEY_PENDING_PAYLOAD, JSONObject(payload).toString())
            .apply()
    }

    /**
     * The route payload of the intent that opened (or re-opened) the app:
     * our own JSON extra from a foreground notification, or the flat string
     * extras FCM puts on a notification-payload tap. Only the keys Dart's
     * parser honours are forwarded.
     */
    fun payloadFromIntent(intent: Intent?): Map<String, String>? {
        if (intent == null) return null
        intent.getStringExtra(EXTRA_PAYLOAD)?.let { raw ->
            decodePayload(raw)?.let { return it }
        }
        val extras: Bundle = intent.extras ?: return null
        val payload = mutableMapOf<String, String>()
        for (key in ROUTE_KEYS) {
            val value = extras.get(key)
            if (value is String && value.isNotEmpty()) payload[key] = value
        }
        return payload.takeIf { it.isNotEmpty() }
    }

    private val ROUTE_KEYS =
        listOf("documentId", "document_id", "docId", "route", "url", "path", "notificationAction", "notificationId", "category")

    private fun decodePayload(raw: String): Map<String, String>? = try {
        val json = JSONObject(raw)
        val payload = mutableMapOf<String, String>()
        for (key in json.keys()) {
            val value = json.opt(key)
            if (value is String && value.isNotEmpty()) payload[key] = value
        }
        payload.takeIf { it.isNotEmpty() }
    } catch (_: Exception) {
        null
    }

    private fun prefs(context: Context) =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
