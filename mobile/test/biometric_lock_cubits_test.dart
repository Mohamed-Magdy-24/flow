import 'dart:async';

import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/features/productivity/biometric_gate.dart';
import 'package:flow_mobile/features/productivity/biometric_lock_cubits.dart';

class _FakeAuthenticator implements BiometricAuthenticator {
  _FakeAuthenticator({
    this.availabilityResult = BiometricAvailability.available,
    this.authenticateResult = BiometricResult.success,
  });

  BiometricAvailability availabilityResult;
  BiometricResult authenticateResult;
  int prompts = 0;
  Completer<BiometricResult>? heldPrompt;

  @override
  Future<BiometricAvailability> availability() async => availabilityResult;

  @override
  Future<BiometricResult> authenticate(String reason) {
    prompts++;
    final held = heldPrompt;
    if (held != null) return held.future;
    return Future.value(authenticateResult);
  }
}

class _FakeStore extends BiometricLockStore {
  _FakeStore(this.value);

  bool value;

  @override
  Future<bool> enabled() async => value;

  @override
  Future<void> setEnabled(bool next) async => value = next;
}

void main() {
  group('biometric lock tile cubit', () {
    test('loads the stored switch and this phone availability', () async {
      final cubit = BiometricLockTileCubit(
        authenticator: _FakeAuthenticator(
          availabilityResult: BiometricAvailability.notEnrolled,
        ),
        store: _FakeStore(true),
      );
      await pumpEventQueue();
      expect(cubit.state.enabled, isTrue);
      expect(cubit.state.availability, BiometricAvailability.notEnrolled);
      expect(cubit.state.switchEnabled, isFalse);
      await cubit.close();
    });

    test('turning on proves the prompt before storing', () async {
      final store = _FakeStore(false);
      final authenticator = _FakeAuthenticator();
      final cubit = BiometricLockTileCubit(
        authenticator: authenticator,
        store: store,
      );
      await pumpEventQueue();
      await cubit.toggle(true, reason: 'reason');
      expect(authenticator.prompts, 1);
      expect(store.value, isTrue);
      expect(cubit.state.enabled, isTrue);
      expect(cubit.state.busy, isFalse);
      await cubit.close();
    });

    test('a failed proof leaves the lock off and unstored', () async {
      final store = _FakeStore(false);
      final cubit = BiometricLockTileCubit(
        authenticator: _FakeAuthenticator(
          authenticateResult: BiometricResult.failed,
        ),
        store: store,
      );
      await pumpEventQueue();
      await cubit.toggle(true, reason: 'reason');
      expect(store.value, isFalse);
      expect(cubit.state.enabled, isFalse);
      expect(cubit.state.busy, isFalse);
      await cubit.close();
    });

    test('turning off never needs the prompt', () async {
      final store = _FakeStore(true);
      final authenticator = _FakeAuthenticator();
      final cubit = BiometricLockTileCubit(
        authenticator: authenticator,
        store: store,
      );
      await pumpEventQueue();
      await cubit.toggle(false, reason: 'reason');
      expect(authenticator.prompts, 0);
      expect(store.value, isFalse);
      expect(cubit.state.enabled, isFalse);
      await cubit.close();
    });

    test('a second toggle while busy is ignored', () async {
      final authenticator = _FakeAuthenticator()
        ..heldPrompt = Completer<BiometricResult>();
      final cubit = BiometricLockTileCubit(
        authenticator: authenticator,
        store: _FakeStore(false),
      );
      await pumpEventQueue();
      final first = cubit.toggle(true, reason: 'reason');
      await cubit.toggle(true, reason: 'reason');
      expect(authenticator.prompts, 1);
      expect(cubit.state.busy, isTrue);
      authenticator.heldPrompt!.complete(BiometricResult.success);
      await first;
      expect(cubit.state.busy, isFalse);
      await cubit.close();
    });
  });

  group('biometric lock gate cubit', () {
    BiometricLockGateCubit gate(
      _FakeAuthenticator authenticator,
      bool stored,
    ) => BiometricLockGateCubit(
      authenticator: authenticator,
      store: _FakeStore(stored),
      reason: 'reason',
    );

    test('lock off lets the signed-in app straight through', () async {
      final authenticator = _FakeAuthenticator();
      final cubit = gate(authenticator, false);
      await pumpEventQueue();
      expect(cubit.state.unlocked, isTrue);
      expect(authenticator.prompts, 0);
      await cubit.close();
    });

    test('lock on prompts and unlocks on success', () async {
      final cubit = gate(_FakeAuthenticator(), true);
      await pumpEventQueue();
      expect(cubit.state.unlocked, isTrue);
      await cubit.close();
    });

    test('lock on with nothing enrolled falls back to password', () async {
      final cubit = gate(
        _FakeAuthenticator(
          availabilityResult: BiometricAvailability.notEnrolled,
        ),
        true,
      );
      await pumpEventQueue();
      expect(cubit.state.unlocked, isFalse);
      // The gate screen still offers the unlock button here (only the
      // lockout hides it), with the password beside it.
      expect(cubit.state.canRetry, isTrue);
      await cubit.close();
    });

    test('failures offer a retry until the lockout', () async {
      final cubit = gate(
        _FakeAuthenticator(authenticateResult: BiometricResult.failed),
        true,
      );
      await pumpEventQueue();
      expect(cubit.state.unlocked, isFalse);
      expect(cubit.state.canRetry, isTrue);
      for (var i = 1; i < BiometricGate.maxFailures; i++) {
        await cubit.prompt(reason: 'reason');
      }
      expect(cubit.state.lockedOut, isTrue);
      expect(cubit.state.canRetry, isFalse);
      await cubit.close();
    });
  });
}
