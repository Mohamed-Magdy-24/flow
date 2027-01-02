import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/settings/domain/entities/pin.dart';
import 'package:flow_mobile/features/settings/domain/repositories/pin_repository.dart';

/// Which part of the PIN card is open: the standing state, setting the first
/// PIN, or changing the one in use.
enum PinStep { idle, set, change }

class PinState {
  const PinState({
    this.status,
    this.step = PinStep.idle,
    this.password = '',
    this.currentPin = '',
    this.pin = '',
    this.busy = false,
    this.unavailable = false,
  });

  final PinStatus? status;
  final PinStep step;
  final String password;
  final String currentPin;
  final String pin;
  final bool busy;

  /// The route answered nothing usable (an older server), so the card says so
  /// instead of offering a button that cannot work.
  final bool unavailable;

  /// Six digits, which is what the server accepts and the screen asks for.
  bool get pinReady => pin.trim().length == 6;

  bool get canSave => password.isNotEmpty && pinReady;

  bool get canChange => currentPin.trim().length == 6 && pinReady;

  PinState copyWith({
    PinStatus? status,
    PinStep? step,
    String? password,
    String? currentPin,
    String? pin,
    bool? busy,
    bool? unavailable,
  }) => PinState(
    status: status ?? this.status,
    step: step ?? this.step,
    password: password ?? this.password,
    currentPin: currentPin ?? this.currentPin,
    pin: pin ?? this.pin,
    busy: busy ?? this.busy,
    unavailable: unavailable ?? this.unavailable,
  );
}

/// The PIN card's one state machine. Every write is judged on the server; the
/// card only carries the digits and reads the answer.
class PinCubit extends Cubit<PinState> {
  PinCubit(this._repo, this._notice) : super(const PinState()) {
    load();
  }

  final PinRepository _repo;
  final NoticeCubit _notice;

  Future<void> load() async {
    try {
      final status = await _repo.status();
      if (!isClosed) emit(state.copyWith(status: status, unavailable: false));
    } catch (_) {
      if (!isClosed) emit(state.copyWith(unavailable: true));
    }
  }

  void open(PinStep step) => emit(state.copyWith(step: step));

  void setPassword(String value) => emit(state.copyWith(password: value));

  void setCurrentPin(String value) => emit(state.copyWith(currentPin: value));

  void setPin(String value) => emit(state.copyWith(pin: value));

  void reset() => emit(
    state.copyWith(
      step: PinStep.idle,
      password: '',
      currentPin: '',
      pin: '',
    ),
  );

  Future<void> save() async {
    if (!state.canSave || state.busy) return;
    emit(state.copyWith(busy: true));
    try {
      await _repo.setPin(state.password, state.pin.trim());
      reset();
      _notice.show('account.pinSaved');
      await load();
    } catch (e) {
      _notice.fail(e);
    } finally {
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }

  Future<void> change() async {
    if (!state.canChange || state.busy) return;
    emit(state.copyWith(busy: true));
    try {
      await _repo.changePin(state.currentPin.trim(), state.pin.trim());
      reset();
      _notice.show('account.pinChanged');
      await load();
    } catch (e) {
      _notice.fail(e);
    } finally {
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }
}
