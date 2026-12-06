import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

class AccountState {
  const AccountState({this.me, this.failure, this.avatar, this.sessions = const [], this.saving = false, this.changing = false, this.photoBusy = false});
  final JsonMap? me;
  final Failure? failure;
  final List<int>? avatar;
  final List<JsonMap> sessions;
  final bool saving, changing, photoBusy;

  AccountState copyWith({JsonMap? me, Failure? failure, List<int>? avatar, bool clearAvatar = false, List<JsonMap>? sessions, bool? saving, bool? changing, bool? photoBusy}) => AccountState(
        me: me ?? this.me,
        failure: failure ?? this.failure,
        avatar: clearAvatar ? null : (avatar ?? this.avatar),
        sessions: sessions ?? this.sessions,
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
      emit(state.copyWith(me: me));
      unawaited(_loadAvatar());
    } catch (e) {
      if (!isClosed) emit(state.copyWith(failure: Failure.from(e)));
    }
    await _loadSessions();
  }

  Future<void> _loadAvatar() async {
    final me = state.me;
    if (me == null || me['hasAvatar'] != true || me['id'] == null) {
      if (!isClosed) emit(state.copyWith(clearAvatar: true));
      return;
    }
    try {
      final bytes = await _repo.avatar('${me['id']}');
      if (!isClosed) emit(state.copyWith(avatar: bytes));
    } catch (_) {}
  }

  Future<void> _loadSessions() async {
    try {
      final items = await _repo.sessions();
      if (!isClosed) emit(state.copyWith(sessions: items));
    } catch (_) {}
  }

  Future<void> uploadPhoto(String filename, List<int> bytes) async {
    emit(state.copyWith(photoBusy: true));
    try {
      await _repo.uploadAvatar(filename, bytes);
      _notice.show('account.photoSaved');
      await load();
    } catch (e) {
      _notice.show(e is ApiException && e.status == 400 ? 'account.photoTooBig' : Failure.from(e).messageKey);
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

  Future<void> saveProfile({required String name, required String job, required String phone}) async {
    emit(state.copyWith(saving: true));
    try {
      await _repo.updateProfile(fullName: name.trim(), jobTitle: job.trim().isEmpty ? null : job.trim(), phone: phone.trim().isEmpty ? null : phone.trim());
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

/// Which notification events are muted. A tap flips the switch at once and rolls back if the save fails.
class NotificationPrefsCubit extends Cubit<ResourceState<Set<String>>> {
  NotificationPrefsCubit(this._repo, this._notice) : super(const ResourceLoading()) {
    _load();
  }
  final ProfileRepository _repo;
  final NoticeCubit _notice;

  Future<void> _load() async {
    try {
      final muted = await _repo.mutedEvents();
      if (!isClosed) emit(ResourceLoaded(muted));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }

  Future<void> toggle(String event, bool muted) async {
    final current = state;
    if (current is! ResourceLoaded<Set<String>>) return;
    final before = {...current.data};
    emit(ResourceLoaded(muted ? ({...before, event}) : ({...before}..remove(event))));
    try {
      await _repo.setEventMuted(event, muted);
    } catch (e) {
      if (isClosed) return;
      emit(ResourceLoaded(before));
      _notice.fail(e);
    }
  }
}

class AuditState {
  const AuditState({this.rows = const [], this.page = 0, this.total = 0, this.loading = true, this.failure});
  final List<JsonMap> rows;
  final int page, total;
  final bool loading;
  final Failure? failure;
}

/// The audit log: pages of rows, optionally for one document number.
class AuditCubit extends Cubit<AuditState> {
  AuditCubit(this._repo) : super(const AuditState()) {
    more(document: '', reset: true);
  }
  final CollaborationRepository _repo;

  Future<void> more({required String document, bool reset = false}) async {
    final base = reset ? const AuditState() : state;
    emit(AuditState(rows: base.rows, page: base.page, total: base.total, loading: true));
    try {
      final d = document.trim();
      final m = await _repo.auditPage(page: base.page + 1, document: d.isEmpty ? null : d);
      if (isClosed) return;
      final rows = [...base.rows, ...m.list('items')];
      emit(AuditState(rows: rows, page: base.page + 1, total: (m['total'] as num?)?.toInt() ?? rows.length, loading: false));
    } catch (e) {
      if (!isClosed) emit(AuditState(rows: base.rows, page: base.page, total: base.total, loading: false, failure: Failure.from(e)));
    }
  }
}

/// The delegations list, and what a manager or requester can do with it.
class DelegationsCubit extends Cubit<ResourceState<List<JsonMap>>> {
  DelegationsCubit(this._repo, this._notice, {required this.canManage}) : super(const ResourceLoading()) {
    reload();
  }
  final CollaborationRepository _repo;
  final NoticeCubit _notice;
  final bool canManage;

  Future<void> reload() async {
    emit(const ResourceLoading());
    try {
      final items = canManage ? await _repo.delegations() : <JsonMap>[];
      if (!isClosed) emit(ResourceLoaded(items));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }

  Future<void> delete(String id) async {
    try {
      await _repo.deleteDelegation(id);
      _notice.show('saved');
      await reload();
    } catch (e) {
      _notice.fail(e);
    }
  }

  /// The people a delegation can go to, or null (reason shown) when the list could not be read.
  Future<List<JsonMap>?> contacts() async {
    try {
      return await _repo.contacts();
    } catch (e) {
      _notice.fail(e);
      return null;
    }
  }
}

class DelegationFormState {
  const DelegationFormState({this.users = const [], this.busy = false});
  final List<JsonMap> users;
  final bool busy;
}

/// The new-delegation sheet. The list of other users (for acting on someone's behalf) is optional.
class DelegationFormCubit extends Cubit<DelegationFormState> {
  DelegationFormCubit(this._repo, this._notice) : super(const DelegationFormState()) {
    _loadUsers();
  }
  final CollaborationRepository _repo;
  final NoticeCubit _notice;

  Future<void> _loadUsers() async {
    try {
      final users = await _repo.users();
      if (!isClosed) emit(DelegationFormState(users: users));
    } catch (_) {}
  }

  Future<bool> save({required String delegateId, String? delegatorId, required DateTime start, required DateTime end}) async {
    emit(DelegationFormState(users: state.users, busy: true));
    try {
      await _repo.createDelegation(delegateId: delegateId, delegatorId: delegatorId, startsAt: start, endsAt: end);
      return true;
    } catch (e) {
      emit(DelegationFormState(users: state.users));
      _notice.fail(e);
      return false;
    }
  }
}
