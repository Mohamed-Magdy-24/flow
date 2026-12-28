import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/shell/domain/entities/document_filter_params.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_filter_actions.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_state.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_item_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_notification_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_saved_filter_dto.dart';

export 'package:flow_mobile/features/shell/presentation/cubit/shell_state.dart';
export 'package:flow_mobile/features/shell/presentation/dtos/shell_saved_filter_dto.dart'
    show shellExtraFilterKeys;

/// The app shell: who is signed in, the counters, and the list the user
/// is looking at.
class ShellCubit extends Cubit<ShellState> {
  ShellCubit(
    this._shell,
    this._profile, {
    ShellView initialView = ShellView.home,
  }) : super(ShellState(view: initialView)) {
    _loadMe();
    if (initialView != ShellView.home) open(initialView);
    // Live notifications, same channel as the web: a ping refetches the
    // counters and, when a live list is open, that list. No polling.
    _pings = _shell.realtimePings().listen((_) {
      if (isClosed) return;
      _loadCounts();
      if (state.view == ShellView.notifications ||
          state.view == ShellView.approvals ||
          state.view == ShellView.messages) {
        open(
          state.view,
          query: state.query,
          status: state.status,
          type: state.type,
          sort: state.sort,
          filters: state.filters,
        );
      }
    }, onError: (_) {});
  }

  final ShellRepository _shell;
  final ProfileRepository _profile;
  late final StreamSubscription<void> _pings;

  @override
  Future<void> close() async {
    await _pings.cancel();
    return super.close();
  }

  String? get activeSite => _shell.activeSite;
  set activeSite(String? siteId) => _shell.activeSite = siteId;

  /// Profile and counters. Each one is optional: a failure leaves the
  /// shell usable.
  Future<void> _loadMe() async {
    await _optional(() async {
      final me = await _profile.me();
      if (!isClosed) {
        emit(state.copy(account: ShellAccountDto.fromMe(me), hasAccount: true));
      }
    });
    await _optional(() async {
      final types = await _shell.documentTypes();
      if (!isClosed) emit(state.copy(types: types));
    });
    await _loadCounts();
  }

  /// One optional read: a failure is logged and leaves the shell as it was.
  Future<void> _optional(Future<void> Function() job) async {
    try {
      await job();
    } catch (e, st) {
      FlowErrorLog.swallowed('shell', e, st);
    }
  }

  Future<void> reloadMe() => _loadMe();

  Future<void> _loadCounts() async {
    final capabilities = state.account.capabilities;
    final counts = await _shell.counts(
      approver: state.approver,
      manageRequests: capabilities.canManageRequests,
      checkPendingChanges: capabilities.canCheckPendingChanges,
    );
    if (!isClosed) emit(state.copy(counts: counts));
  }

  /// Shows [view]. Leaving a view clears the search and the filters, the
  /// way the web resets its list.
  Future<void> open(
    ShellView view, {
    String? query,
    String? status,
    String? type,
    String? sort,
    DocumentFilterParams? filters,
  }) async {
    final same = view == state.view;
    final q = same ? (query ?? state.query) : (query ?? '');
    final st = same ? (status ?? state.status) : (status ?? '');
    final ty = same ? (type ?? state.type) : (type ?? '');
    final so = same ? (sort ?? state.sort) : (sort ?? '');
    final fi = same
        ? (filters ?? state.filters)
        : (filters ?? const DocumentFilterParams.empty());
    emit(
      state.copy(
        view: view,
        items: view == ShellView.home
            ? const ResourceLoaded(<ShellListItemDto>[])
            : const ResourceLoading(),
        query: q,
        status: st,
        type: ty,
        sort: so,
        filters: fi,
      ),
    );
    _loadCounts();
    if (view == ShellView.home) return;
    try {
      final items = await _shell.list(
        view,
        query: q,
        status: st,
        type: ty,
        sort: so,
        filters: fi,
      );
      if (!isClosed &&
          state.view == view &&
          state.query == q &&
          state.status == st &&
          state.type == ty &&
          state.sort == so &&
          state.filters == fi) {
        emit(state.copy(items: ResourceLoaded(items)));
      }
    } catch (e) {
      if (!isClosed && state.view == view) {
        emit(state.copy(items: ResourceFailed(Failure.from(e))));
      }
    }
  }

  Future<void> reload() => open(state.view);
  Future<void> search(String text) => _actions.search(text);
  Future<void> filter({String? status, String? type, String? sort}) =>
      _actions.filter(status: status, type: type, sort: sort);
  Future<void> applyFilters(DocumentFilterParams filters) =>
      _actions.applyFilters(filters);
  Future<void> clearFilters() => _actions.clearFilters();
  Future<void> loadFilterSheet() => _actions.loadFilterSheet();
  Future<void> applySavedFilter(ShellSavedFilterDto saved) =>
      _actions.applySavedFilter(saved);

  ShellFilterActions get _actions => ShellFilterActions(
    shell: _shell,
    state: () => state,
    update: (copy) {
      if (!isClosed) emit(copy(state));
    },
    openView: open,
    reloadMe: reloadMe,
  );

  Future<void> saveCurrentFilter(String name) =>
      _actions.saveCurrentFilter(name);
  Future<void> renameSavedFilter(String id, String name) =>
      _actions.renameSavedFilter(id, name);
  Future<void> updateSavedFilterToCurrent(String id) =>
      _actions.updateSavedFilterToCurrent(id);
  Future<void> shareSavedFilter(String id, ShellFilterShareRequestDto share) =>
      _actions.shareSavedFilter(id, share);
  Future<void> unshareSavedFilter(String id, String shareId) =>
      _actions.unshareSavedFilter(id, shareId);
  Future<void> deleteSavedFilter(String id) => _actions.deleteSavedFilter(id);
  Future<void> openNotification(ShellNotificationDto note) =>
      _actions.openNotification(note);
  Future<void> markAllRead() => _actions.markAllRead();
  Future<bool> actOnNotification(
    ShellNotificationDto note,
    String action, {
    String? comment,
  }) => _actions.actOnNotification(note, action, comment: comment);
  Future<void> logout() => _shell.logout();
}
