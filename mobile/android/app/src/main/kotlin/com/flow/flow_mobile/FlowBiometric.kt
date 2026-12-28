package com.flow.flow_mobile

import android.app.Activity
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricPrompt
import android.os.Build
import android.os.CancellationSignal
import io.flutter.plugin.common.MethodChannel
import java.util.concurrent.Executors

/**
 * Native biometric prompt (#37) through the platform BiometricPrompt — no
 * pub package and no AndroidX dependency of our own. Answers the Dart
 * contract in biometric_gate.dart: availability is
 * available/notEnrolled/unavailable, authenticate is
 * success/failed/cancelled/unavailable. Below Android 9 (no platform
 * prompt) or with no hardware it reports unavailable and the app falls
 * back to the password; it never pretends a fingerprint was checked.
 */
object FlowBiometric {
    const val CHANNEL = "com.flow.flow_mobile/biometric"

    fun register(activity: Activity, channel: MethodChannel) {
        channel.setMethodCallHandler { call, result ->
            when (call.method) {
                "availability" -> result.success(availability(activity))
                "authenticate" -> authenticate(
                    activity,
                    (call.argument<String>("reason") ?: "Unlock Flow").take(80),
                    result,
                )
                else -> result.notImplemented()
            }
        }
    }

    private fun availability(activity: Activity): String {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return "unavailable"
        return try {
            val manager = activity.getSystemService(BiometricManager::class.java)
                ?: return "unavailable"
            when (manager.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK)) {
                BiometricManager.BIOMETRIC_SUCCESS -> "available"
                BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED -> "notEnrolled"
                else -> "unavailable"
            }
        } catch (_: Exception) {
            "unavailable"
        }
    }

    private fun authenticate(activity: Activity, reason: String, result: MethodChannel.Result) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P ||
            availability(activity) != "available"
        ) {
            result.success("unavailable")
            return
        }
        var answered = false
        fun answer(value: String) {
            if (answered) return
            answered = true
            activity.runOnUiThread { result.success(value) }
        }
        try {
            val prompt = BiometricPrompt.Builder(activity)
                .setTitle(reason)
                .setNegativeButton(
                    activity.getString(android.R.string.cancel),
                    Executors.newSingleThreadExecutor(),
                ) { _, _ -> answer("cancelled") }
                .build()
            prompt.authenticate(
                CancellationSignal(),
                Executors.newSingleThreadExecutor(),
                object : BiometricPrompt.AuthenticationCallback() {
                    override fun onAuthenticationSucceeded(
                        authResult: BiometricPrompt.AuthenticationResult,
                    ) = answer("success")

                    override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                        answer(
                            // The platform class names its codes BIOMETRIC_ERROR_* (androidx's
                            // ERROR_* names do not exist here, and this file uses the platform
                            // prompt on purpose). A cancelled negative button answers through the
                            // listener passed to setNegativeButton above, so it needs no code here.
                            when (errorCode) {
                                BiometricPrompt.BIOMETRIC_ERROR_USER_CANCELED,
                                BiometricPrompt.BIOMETRIC_ERROR_CANCELED -> "cancelled"
                                BiometricPrompt.BIOMETRIC_ERROR_HW_NOT_PRESENT,
                                BiometricPrompt.BIOMETRIC_ERROR_HW_UNAVAILABLE,
                                BiometricPrompt.BIOMETRIC_ERROR_NO_BIOMETRICS -> "unavailable"
                                else -> "failed"
                            },
                        )
                    }
                    // onAuthenticationFailed is one bad read; the prompt
                    // stays open for another try, so nothing answers yet.
                },
            )
        } catch (_: Exception) {
            answer("unavailable")
        }
    }
}
