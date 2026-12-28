import 'dart:async';

import 'package:flow_mobile/core/error/error_reporting.dart';

import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/account_dto.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';

class AccountState {
  const AccountState({
    this.me,
    this.profile,
    this.failure,
    this.avatar,
    this.sessions = const [],
    this.singleSession = false,
    this.saving = false,
    this.changing = false,
    this.photoBusy = false,
  });

  /// The signed-in account, parsed once on load. The access-requests
  /// card rebuilds the payload its contract takes from this.
  final MeAccount? me;

  /// The same account as this page prints it, parsed once on load.
  final AccountProfileDto? profile;
  final Failure? failure;
  final List<int>? avatar;
  final List<AccountSessionDto> sessions;
  final bool singleSession;
  final bool saving, changing, photoBusy;

  AccountState copyWith({
    MeAccount? me,
    AccountProfileDto? profile,
    Failure? failure,
    List<int>? avatar,
    bool clearAvatar = false,
    List<AccountSessionDto>? sessions,
    bool? singleSession,
    bool? saving,
    bool? changing,
    bool? photoBusy,
  }) => AccountState(
    me: me ?? this.me,
    profile: profile ?? this.profile,
    failure: failure ?? this.failure,
    avatar: clearAvatar ? null : (avatar ?? this.avatar),
    sessions: sessions ?? this.sessions,
    singleSession: singleSession ?? this.singleSession,
    saving: saving ?? this.saving,
    changing: changing ?? this.changing,
    photoBusy: photoBusy ?? this.photoBusy,
  );
}

/// The account page: profile, photo, password and signed-in devices.
class AccountCubit extends Cubit<AccountState> {
  AccountCubit(this._repo, this._notice) : super(const AccountState()) {
    load();
  }
  final ProfileRepository _repo;
  final NoticeCubit _notice;

  Future<void> load() async {
    try {
      final me = await _repo.me();
      if (isClosed) return;
      emit(state.copyWith(me: me, profile: AccountProfileDto.fromMe(me)));
      unawaited(_loadAvatar());
    } catch (e) {
      if (!isClosed) emit(state.copyWith(failure: Failure.from(e)));
    }
    await _loadSessions();
  }

  Future<void> _loadAvatar() async {
    final profile = state.profile;
    final id = profile?.id;
    if (profile == null || state.me?.avatarOnFile != true || id == null) {
      if (!isClosed) emit(state.copyWith(clearAvatar: true));
      return;
    }
    try {
      final bytes = await _repo.avatar(id);
      if (!isClosed) emit(state.copyWith(avatar: bytes));
    } catch (e, st) {
      FlowErrorLog.swallowed('account', e, st);
    }
  }

  Future<void> _loadSessions() async {
    try {
      final items = await _repo.sessions();
      final single = await _repo.singleSession().catchError((_) => false);
      if (!isClosed) {
        emit(state.copyWith(sessions: items, singleSession: single));
      }
    } catch (e, st) {
      FlowErrorLog.swallowed('account', e, st);
    }
  }

  /// One session only (#45): turning it on ends every other device now.
  Future<void> setSingleSession(bool enabled) async {
    emit(state.copyWith(singleSession: enabled));
    try {
      await _repo.setSingleSession(enabled);
      _notice.show('saved');
      await _loadSessions();
    } catch (e) {
      if (!isClosed) emit(state.copyWith(singleSession: !enabled));
      _notice.fail(e);
    }
  }

  Future<void> uploadPhoto(String filename, List<int> bytes) async {
    emit(state.copyWith(photoBusy: true));
    try {
      await _repo.uploadAvatar(filename, bytes);
      _notice.show('account.photoSaved');
      await load();
    } catch (e) {
      _notice.show(
        e is ApiException && e.status == 400
            ? 'account.photoTooBig'
            : Failure.from(e).messageKey,
      );
    } finally {
      if (!isClosed) emit(state.copyWith(photoBusy: false));
    }
  }

  Future<void> removePhoto() async {
    emit(state.copyWith(photoBusy: true));
    try {
      await _repo.removeAvatar();
      _notice.show('account.photoRemoved');
      await load();
    } catch (e) {
      _notice.fail(e);
    } finally {
      if (!isClosed) emit(state.copyWith(photoBusy: false));
    }
  }

  Future<void> saveProfile({
    required String name,
    required String job,
    required String phone,
  }) async {
    emit(state.copyWith(saving: true));
    try {
      await _repo.updateProfile(
        fullName: name.trim(),
        jobTitle: job.trim().isEmpty ? null : job.trim(),
        phone: phone.trim().isEmpty ? null : phone.trim(),
      );
      _notice.show('saved');
      await load();
    } catch (e) {
      _notice.fail(e);
    } finally {
      if (!isClosed) emit(state.copyWith(saving: false));
    }
  }

  /// True when the password changed.
  Future<bool> changePassword(String current, String next) async {
    emit(state.copyWith(changing: true));
    try {
      await _repo.changePassword(current: current, next: next);
      _notice.show('account.passwordChanged');
      await _loadSessions();
      return true;
    } catch (e) {
      _notice.fail(e);
      return false;
    } finally {
      if (!isClosed) emit(state.copyWith(changing: false));
    }
  }

  /// Ends one device, or every other one when [id] is null.
  Future<void> endSession(String? id) async {
    try {
      await _repo.endSession(id);
      _notice.show('saved');
      await _loadSessions();
    } catch (e) {
      _notice.fail(e);
    }
  }
}
