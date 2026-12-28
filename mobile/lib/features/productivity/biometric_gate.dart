import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Biometric login gate (#37). The platform prompt goes through a method
/// channel so no new package is added: Android answers on
/// `com.flow.flow_mobile/biometric` with the platform BiometricPrompt
/// (FlowBiometric.kt, USE_BIOMETRIC). There is no iOS target in this repo;
/// where nothing answers, availability reports `unavailable` and the app
/// falls back to the password — it never pretends a fingerprint was checked.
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
          outcome: next.lockedOut
              ? GateOutcome.lockedOut
              : GateOutcome.usePassword,
          gate: next,
        );
      }(),
    };
  }
}

/// Whether the person turned the biometric lock on for this phone. Stored
/// in secure storage beside the session; turning it off never needs the
/// prompt, so a broken sensor can never lock anyone out of their account.
class BiometricLockStore {
  const BiometricLockStore([this._storage = const _SecureBiometricStorage()]);

  final BiometricFlagStorage _storage;
  static const _key = 'flow_biometric_lock';

  Future<bool> enabled() async => await _storage.read(_key) == '1';
  Future<void> setEnabled(bool value) =>
      value ? _storage.write(_key, '1') : _storage.delete(_key);
}

abstract interface class BiometricFlagStorage {
  Future<String?> read(String key);
  Future<void> write(String key, String value);
  Future<void> delete(String key);
}

class _SecureBiometricStorage implements BiometricFlagStorage {
  const _SecureBiometricStorage();
  static const _storage = FlutterSecureStorage();

  @override
  Future<String?> read(String key) => _storage.read(key: key);

  @override
  Future<void> write(String key, String value) =>
      _storage.write(key: key, value: value);

  @override
  Future<void> delete(String key) => _storage.delete(key: key);
}
