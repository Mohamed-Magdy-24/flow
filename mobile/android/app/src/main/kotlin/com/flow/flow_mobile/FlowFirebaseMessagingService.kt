package com.flow.flow_mobile

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import org.json.JSONObject

/**
 * Receives FCM messages and shows them as system notifications, whether the
 * app is in the foreground, background, or closed. A notification payload
 * the system displays itself (background) taps through MainActivity's
 * intent extras; a data payload, and anything arriving in the foreground,
 * is shown here with the same tap target.
 *
 * The server sends the title and body already in the person's language
 * (the locale registered with the token); the string resources are only
 * the generic fallback when it sends neither.
 */
class FlowFirebaseMessagingService : FirebaseMessagingService() {

    override fun onNewToken(token: String) {
        FlowPush.storeToken(applicationContext, token)
    }

    override fun onMessageReceived(message: RemoteMessage) {
        val data = message.data
        val title = message.notification?.title
            ?: data["title"]
            ?: getString(R.string.flow_notification_fallback_title)
        val body = message.notification?.body
            ?: data["body"]
            ?: data["message"]
            ?: getString(R.string.flow_notification_fallback_body)

        // Everything the server sent, plus the shown text, rides the tap so
        // Dart can route it (documentId / route) exactly as sent.
        val payload = JSONObject()
        for ((key, value) in data) payload.put(key, value)
        if (!payload.has("title")) payload.put("title", title)
        if (!payload.has("body")) payload.put("body", body)

        showNotification(
            id = (message.messageId ?: payload.toString()).hashCode(),
            title = title,
            body = body,
            payloadJson = payload.toString(),
            actionable = data["category"] == "paper_approval",
        )
    }

    private fun showNotification(id: Int, title: String, body: String, payloadJson: String, actionable: Boolean = false) {
        ensureChannel(this)
        val intent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                Intent.FLAG_ACTIVITY_CLEAR_TOP or
                Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra(FlowPush.EXTRA_PAYLOAD, payloadJson)
        }
        val pending = PendingIntent.getActivity(
            this,
            id,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        // Framework builder only, no AndroidX dependency of our own: the
        // channel constructor from Android 8, the plain one before it.
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, FlowPush.NOTIFICATION_CHANNEL_ID)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
        }
        builder
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(Notification.BigTextStyle().bigText(body))
            .setPriority(Notification.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pending)
        // Approve / Return buttons (#36). They open the paper inside the
        // signed-in app with the chosen action named in the payload; the
        // decision itself is confirmed there, where authority, version and
        // signature checks run — a notification button never decides alone.
        if (actionable) {
            for ((action, label) in listOf(
                "approve" to R.string.flow_notification_action_approve,
                "return" to R.string.flow_notification_action_return,
            )) {
                val actionPayload = JSONObject(payloadJson).put("notificationAction", action)
                val actionIntent = Intent(this, MainActivity::class.java).apply {
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                        Intent.FLAG_ACTIVITY_CLEAR_TOP or
                        Intent.FLAG_ACTIVITY_SINGLE_TOP
                    putExtra(FlowPush.EXTRA_PAYLOAD, actionPayload.toString())
                }
                val actionPending = PendingIntent.getActivity(
                    this,
                    id * 31 + action.hashCode(),
                    actionIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                )
                builder.addAction(
                    Notification.Action.Builder(null, getString(label), actionPending).build(),
                )
            }
        }
        val notification = builder.build()
        try {
            // Without POST_NOTIFICATIONS this is a silent no-op on
            // Android 13+, which is the person's choice to make.
            val manager =
                getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            manager.notify(id, notification)
        } catch (_: SecurityException) {
            // Permission revoked between check and post; nothing to show.
        }
    }

    companion object {
        /** The one channel every Flow notification lands in. */
        fun ensureChannel(context: Context) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
            val manager =
                context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (manager.getNotificationChannel(FlowPush.NOTIFICATION_CHANNEL_ID) != null) return
            val channel = NotificationChannel(
                FlowPush.NOTIFICATION_CHANNEL_ID,
                context.getString(R.string.flow_notification_channel_name),
                NotificationManager.IMPORTANCE_HIGH,
            ).apply {
                description =
                    context.getString(R.string.flow_notification_channel_description)
            }
            manager.createNotificationChannel(channel)
        }
    }
}
