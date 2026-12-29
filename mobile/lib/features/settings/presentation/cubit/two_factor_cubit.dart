import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/features/settings/domain/entities/two_factor.dart';
import 'package:flow_mobile/features/settings/domain/repositories/two_factor_repository.dart';

/// Which part of the two-factor card is open: the standing state, the
/// password that starts an enrollment, the code that confirms it, the
/// recovery codes, or the password-and-code pair that turns it off or
/// replaces the codes.
enum TwoFactorStep { idle, enroll, confirm, codes, disable, regenerate }

class TwoFactorState {
  const TwoFactorState({
    this.status,
    this.step = TwoFactorStep.idle,
    this.password = '',
    this.code = '',
    this.enrollment,
    this.recoveryCodes = const [],
    this.busy = false,
    this.unavailable = false,
  });

  final TwoFactorStatus? status;
  final TwoFactorStep step;
  final String password;
  final String code;
  final TwoFactorEnrollment? enrollment;
  final List<String> recoveryCodes;
  final bool busy;

  /// The route answered nothing usable (an installation without the
  /// encryption secret, or an older server), so the card says so instead of
  /// offering a button that cannot work.
  final bool unavailable;

  /// A code the server would look at: six characters or more.
  bool get codeReady => code.trim().length >= 6;

  TwoFactorState copyWith({
    TwoFactorStatus? status,
    TwoFactorStep? step,
    String? password,
    String? code,
    TwoFactorEnrollment? enrollment,
    bool clearEnrollment = false,
    List<String>? recoveryCodes,
    bool? busy,
    bool? unavailable,
  }) => TwoFactorState(
    status: status ?? this.status,
    step: step ?? this.step,
    password: password ?? this.password,
    code: code ?? this.code,
    enrollment: clearEnrollment ? null : (enrollment ?? this.enrollment),
    recoveryCodes: recoveryCodes ?? this.recoveryCodes,
    busy: busy ?? this.busy,
    unavailable: unavailable ?? this.unavailable,
  );
}

/// The two-factor card's one state machine. Every write proves the password
/// and, once enrolled, a current code server-side; nothing here decides on
/// its own that the factor is on.
class TwoFactorCubit extends Cubit<TwoFactorState> {
  TwoFactorCubit(this._repo, this._notice) : super(const TwoFactorState()) {
    load();
  }

  final TwoFactorRepository _repo;
  final NoticeCubit _notice;

  Future<void> load() async {
    try {
      final status = await _repo.status();
      if (!isClosed) emit(state.copyWith(status: status, unavailable: false));
    } catch (e, st) {
      if (!isClosed) emit(state.copyWith(unavailable: true));
      FlowErrorLog.swallowed('two-factor', e, st);
    }
  }

  void setPassword(String value) => emit(state.copyWith(password: value));
  void setCode(String value) => emit(state.copyWith(code: value));

  /// Opens one step with empty boxes: a password typed for one action is
  /// never reused by the next.
  void open(TwoFactorStep step) => emit(
    state.copyWith(
      step: step,
      password: '',
      code: '',
      clearEnrollment: true,
      recoveryCodes: const [],
    ),
  );

  void reset() => open(TwoFactorStep.idle);

  Future<void> begin() async {
    if (state.password.isEmpty || state.busy) return;
    emit(state.copyWith(busy: true));
    try {
      final enrollment = await _repo.beginEnrollment(state.password);
      if (isClosed) return;
      emit(
        state.copyWith(
          enrollment: enrollment,
          step: TwoFactorStep.confirm,
          password: '',
          busy: false,
        ),
      );
    } catch (e) {
      _notice.fail(e);
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }

  Future<void> confirm() async {
    if (!state.codeReady || state.busy) return;
    emit(state.copyWith(busy: true));
    try {
      final codes = await _repo.confirmEnrollment(state.code.trim());
      _notice.show('account.twoFactorEnabled');
      if (!isClosed) {
        emit(
          state.copyWith(
            recoveryCodes: codes,
            step: TwoFactorStep.codes,
            code: '',
            busy: false,
            clearEnrollment: true,
          ),
        );
      }
      await load();
    } catch (e) {
      _notice.fail(e);
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }

  Future<void> disable() async {
    if (state.password.isEmpty || !state.codeReady || state.busy) return;
    emit(state.copyWith(busy: true));
    try {
      await _repo.disable(state.password, state.code.trim());
      _notice.show('account.twoFactorDisabled');
      reset();
      await load();
    } catch (e) {
      _notice.fail(e);
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }

  Future<void> regenerate() async {
    if (state.password.isEmpty || !state.codeReady || state.busy) return;
    emit(state.copyWith(busy: true));
    try {
      final codes = await _repo.regenerateRecoveryCodes(
        state.password,
        state.code.trim(),
      );
      _notice.show('account.twoFactorCodesIssued');
      if (!isClosed) {
        emit(
          state.copyWith(
            recoveryCodes: codes,
            step: TwoFactorStep.codes,
            password: '',
            code: '',
            busy: false,
          ),
        );
      }
      await load();
    } catch (e) {
      _notice.fail(e);
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }
}
