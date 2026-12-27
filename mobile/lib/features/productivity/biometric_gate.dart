import 'package:flutter/services.dart';

/// Biometric login gate. The decision logic is complete and tested; the
/// platform prompt goes through a method channel so no new package is added
/// without approval. Until the Android/iOS native side answers on
/// `com.flow.flow_mobile/biometric` (BiometricPrompt / LocalAuthentication,
/// plus USE_BIOMETRIC + NSFaceIDUsageDescription), availability reports
/// `unavailable` and the app falls back to the password — it never pretends
/// a fingerprint was checked.
enum BiometricAvailability { available, notEnrolled, unavailable }

enum BiometricResult { success, failed, cancelled, unavailable }

abstract interface class BiometricAuthenticator {
  Future<BiometricAvailability> availability();
  Future<BiometricResult> authenticate(String reason);
}

class MethodChannelBiometricAuthenticator implements BiometricAuthenticator {
  const MethodChannelBiometricAuthenticator([
    this._channel = const MethodChannel('com.flow.flow_mobile/biometric'),
  ]);

  final MethodChannel _channel;

  @override
  Future<BiometricAvailability> availability() async {
    try {
      final answer = await _channel.invokeMethod<String>('availability');
      return switch (answer) {
        'available' => BiometricAvailability.available,
        'notEnrolled' => BiometricAvailability.notEnrolled,
        _ => BiometricAvailability.unavailable,
      };
    } on MissingPluginException {
      return BiometricAvailability.unavailable;
    } on PlatformException {
      return BiometricAvailability.unavailable;
    }
  }

  @override
  Future<BiometricResult> authenticate(String reason) async {
    try {
      final answer = await _channel.invokeMethod<String>('authenticate', {
        'reason': reason,
      });
      return switch (answer) {
        'success' => BiometricResult.success,
        'cancelled' => BiometricResult.cancelled,
        'unavailable' => BiometricResult.unavailable,
        _ => BiometricResult.failed,
      };
    } on MissingPluginException {
      return BiometricResult.unavailable;
    } on PlatformException {
      return BiometricResult.failed;
    }
  }
}

enum GateOutcome { unlocked, usePassword, lockedOut }

/// Pure gate state: how a biometric attempt ends, with lockout after
/// repeated failures so the prompt cannot be hammered.
class BiometricGate {
  const BiometricGate({this.enabled = false, this.failures = 0});

  static const maxFailures = 5;
  final bool enabled;
  final int failures;

  bool get lockedOut => failures >= maxFailures;

  /// Whether to even offer the biometric prompt on the login screen.
  bool offerPrompt(BiometricAvailability availability) =>
      enabled && !lockedOut && availability == BiometricAvailability.available;

  ({GateOutcome outcome, BiometricGate gate}) apply(BiometricResult result) {
    return switch (result) {
      BiometricResult.success => (
        outcome: GateOutcome.unlocked,
        gate: BiometricGate(enabled: enabled),
      ),
      BiometricResult.cancelled || BiometricResult.unavailable => (
        outcome: GateOutcome.usePassword,
        gate: this,
      ),
      BiometricResult.failed => () {
        final next = BiometricGate(enabled: enabled, failures: failures + 1);
        return (
          outcome: next.lockedOut ? GateOutcome.lockedOut : GateOutcome.usePassword,
          gate: next,
        );
      }(),
    };
  }
}
