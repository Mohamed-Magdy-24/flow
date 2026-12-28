import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/features/productivity/biometric_gate.dart';

void main() {
  group('biometric gate', () {
    test('only offered when enabled, available and not locked out', () {
      const gate = BiometricGate(enabled: true);
      expect(gate.offerPrompt(BiometricAvailability.available), isTrue);
      expect(gate.offerPrompt(BiometricAvailability.unavailable), isFalse);
      expect(
        const BiometricGate().offerPrompt(BiometricAvailability.available),
        isFalse,
      );
    });

    test('success unlocks and clears failures; cancel uses password', () {
      const gate = BiometricGate(enabled: true, failures: 2);
      final ok = gate.apply(BiometricResult.success);
      expect(ok.outcome, GateOutcome.unlocked);
      expect(ok.gate.failures, 0);
      expect(
        gate.apply(BiometricResult.cancelled).outcome,
        GateOutcome.usePassword,
      );
      expect(
        gate.apply(BiometricResult.unavailable).outcome,
        GateOutcome.usePassword,
      );
    });

    test('repeated failures lock the prompt out', () {
      var gate = const BiometricGate(enabled: true);
      for (var i = 0; i < BiometricGate.maxFailures; i++) {
        gate = gate.apply(BiometricResult.failed).gate;
      }
      expect(gate.lockedOut, isTrue);
      expect(gate.offerPrompt(BiometricAvailability.available), isFalse);
    });
  });
}
