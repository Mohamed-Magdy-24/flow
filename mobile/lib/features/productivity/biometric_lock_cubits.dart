import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/features/productivity/biometric_gate.dart';

/// What the biometric lock switch shows: whether the lock is on (null
/// until the store answers), whether this phone can prompt at all, and
/// whether a toggle is already proving itself.
class BiometricLockTileState {
  const BiometricLockTileState({
    this.enabled,
    this.availability,
    this.busy = false,
  });

  final bool? enabled;
  final BiometricAvailability? availability;
  final bool busy;

  /// The switch only moves once the store has answered, no toggle is in
  /// flight, and a biometric is actually enrolled to prove.
  bool get switchEnabled =>
      enabled != null &&
      !busy &&
      availability == BiometricAvailability.available;

  @override
  bool operator ==(Object other) =>
      other is BiometricLockTileState &&
      other.enabled == enabled &&
      other.availability == availability &&
      other.busy == busy;

  @override
  int get hashCode => Object.hash(enabled, availability, busy);
}

/// Drives the biometric lock switch on the account security card (#37).
/// Turning it on first proves the prompt works on this phone; turning it
/// off never needs the prompt, so a broken sensor cannot lock anyone out.
class BiometricLockTileCubit extends Cubit<BiometricLockTileState> {
  BiometricLockTileCubit({required this._authenticator, required this._store})
    : super(const BiometricLockTileState()) {
    _load();
  }

  final BiometricAuthenticator _authenticator;
  final BiometricLockStore _store;

  Future<void> _load() async {
    final enabled = await _store.enabled();
    final availability = await _authenticator.availability();
    if (isClosed) return;
    emit(BiometricLockTileState(enabled: enabled, availability: availability));
  }

  /// [reason] is the prompt sentence in the language on screen at the tap.
  Future<void> toggle(bool value, {required String reason}) async {
    if (state.busy) return;
    emit(
      BiometricLockTileState(
        enabled: state.enabled,
        availability: state.availability,
        busy: true,
      ),
    );
    try {
      if (value) {
        final result = await _authenticator.authenticate(reason);
        if (result != BiometricResult.success) return;
      }
      await _store.setEnabled(value);
      if (!isClosed) {
        emit(
          BiometricLockTileState(
            enabled: value,
            availability: state.availability,
            busy: true,
          ),
        );
      }
    } finally {
      if (!isClosed) {
        emit(
          BiometricLockTileState(
            enabled: state.enabled,
            availability: state.availability,
          ),
        );
      }
    }
  }
}

/// What the cold-start gate shows: unlocked (null while it is still
/// checking, so the app stays hidden), and whether repeated failures
/// have locked the prompt out, leaving only the password.
class BiometricLockGateState {
  const BiometricLockGateState({this.unlocked, this.lockedOut = false});

  final bool? unlocked;
  final bool lockedOut;

  /// The retry prompt is offered only after a failed attempt that has
  /// not yet reached the lockout.
  bool get canRetry => unlocked == false && !lockedOut;

  @override
  bool operator ==(Object other) =>
      other is BiometricLockGateState &&
      other.unlocked == unlocked &&
      other.lockedOut == lockedOut;

  @override
  int get hashCode => Object.hash(unlocked, lockedOut);
}

/// Drives the cold-start gate (#37): when the lock is on and a biometric
/// is enrolled, the signed-in app stays behind the prompt. Cancelling or
/// failing past the lockout signs out to the password screen — the
/// password is always the way back in, never a dead end.
class BiometricLockGateCubit extends Cubit<BiometricLockGateState> {
  BiometricLockGateCubit({
    required this._authenticator,
    required this._store,
    required String reason,
  }) : super(const BiometricLockGateState()) {
    _check(reason);
  }

  final BiometricAuthenticator _authenticator;
  final BiometricLockStore _store;
  BiometricGate _gate = const BiometricGate(enabled: true);

  Future<void> _check(String reason) async {
    final enabled = await _store.enabled();
    if (!enabled) {
      if (!isClosed) emit(const BiometricLockGateState(unlocked: true));
      return;
    }
    final availability = await _authenticator.availability();
    if (!_gate.offerPrompt(availability)) {
      // Lock on but nothing enrolled any more: password, not a dead end.
      if (!isClosed) emit(const BiometricLockGateState(unlocked: false));
      return;
    }
    await prompt(reason: reason);
  }

  /// [reason] is the prompt sentence in the language on screen at the tap.
  Future<void> prompt({required String reason}) async {
    final result = await _authenticator.authenticate(reason);
    if (isClosed) return;
    final applied = _gate.apply(result);
    _gate = applied.gate;
    emit(
      BiometricLockGateState(
        unlocked: applied.outcome == GateOutcome.unlocked,
        lockedOut: _gate.lockedOut,
      ),
    );
  }
}
