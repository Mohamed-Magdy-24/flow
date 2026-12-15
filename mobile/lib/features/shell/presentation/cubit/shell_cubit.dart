import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

class ShellState {
  const ShellState({this.view = ShellView.home, this.me, this.types = const [], this.counts = const ShellCounts(), this.items = const ResourceLoading(), this.query = '', this.status = '', this.type = '', this.sort = ''});
  final ShellView view;
  final JsonMap? me;
  final List<JsonMap> types;
  final ShellCounts counts;
  final ResourceState<List<JsonMap>> items;
  final String query;
  /// The filters the web's list offers beside the search: a status, a document type and a sort.
  final String status;
  final String type;
  final String sort;
  bool get filtered => query.isNotEmpty || status.isNotEmpty || type.isNotEmpty || sort.isNotEmpty;

  JsonMap get effective => (me?['effective'] as Map<String, dynamic>?) ?? const {};
  bool get approver => ((me?['roles'] as List<dynamic>?) ?? const []).any((r) => r != 'standard_user');
  List<JsonMap> get sites => ((me?['sites'] as List<dynamic>?) ?? const []).cast<JsonMap>();

  ShellState copy({ShellView? view, JsonMap? me, List<JsonMap>? types, ShellCounts? counts, ResourceState<List<JsonMap>>? items, String? query, String? status, String? type, String? sort}) =>
      ShellState(
        view: view ?? this.view,
        me: me ?? this.me,
        types: types ?? this.types,
        counts: counts ?? this.counts,
        items: items ?? this.items,
        query: query ?? this.query,
        status: status ?? this.status,
        type: type ?? this.type,
        sort: sort ?? this.sort,
      );
}

/// The app shell: who is signed in, the counters, and the list the user is looking at.
class ShellCubit extends Cubit<ShellState> {
  ShellCubit(this._shell, this._profile) : super(const ShellState()) {
    _loadMe();
  }
  final ShellRepository _shell;
  final ProfileRepository _profile;

  String? get activeSite => _shell.activeSite;
  set activeSite(String? siteId) => _shell.activeSite = siteId;

  /// Profile and counters. Each one is optional: a failure leaves the shell usable.
  Future<void> _loadMe() async {
    try {
      final me = await _profile.me();
      if (!isClosed) emit(state.copy(me: me));
    } catch (e, st) { FlowErrorLog.swallowed('shell', e, st); }
    try {
      final types = await _shell.documentTypes();
      if (!isClosed) emit(state.copy(types: types));
    } catch (e, st) { FlowErrorLog.swallowed('shell', e, st); }
    await _loadCounts();
  }

  Future<void> reloadMe() => _loadMe();

  Future<void> _loadCounts() async {
    final eff = state.effective;
    final counts = await _shell.counts(approver: state.approver, manageRequests: eff['manageAccess'] == true || eff['manageUserRoles'] == true);
    if (!isClosed) emit(state.copy(counts: counts));
  }

  /// Shows [view]. Leaving a view clears the search and the filters, the way the web resets its list.
  Future<void> open(ShellView view, {String? query, String? status, String? type, String? sort}) async {
    final same = view == state.view;
    final q = same ? (query ?? state.query) : (query ?? '');
    final st = same ? (status ?? state.status) : (status ?? '');
    final ty = same ? (type ?? state.type) : (type ?? '');
    final so = same ? (sort ?? state.sort) : (sort ?? '');
    emit(ShellState(view: view, me: state.me, types: state.types, counts: state.counts, items: view == ShellView.home ? const ResourceLoaded(<JsonMap>[]) : const ResourceLoading(), query: q, status: st, type: ty, sort: so));
    _loadCounts();
    if (view == ShellView.home) return;
    try {
      final items = await _shell.list(view, query: q, status: st, type: ty, sort: so);
      if (!isClosed && state.view == view && state.query == q && state.status == st && state.type == ty && state.sort == so) emit(state.copy(items: ResourceLoaded(items)));
    } catch (e) {
      if (!isClosed && state.view == view) emit(state.copy(items: ResourceFailed(Failure.from(e))));
    }
  }

  Future<void> reload() => open(state.view);

  Future<void> search(String text) => open(state.view, query: text.trim());

  /// One filter at a time, each re-reading the list with the others kept, like the web's filter bar.
  Future<void> filter({String? status, String? type, String? sort}) => open(state.view, status: status, type: type, sort: sort);

  Future<void> openNotification(JsonMap note) async {
    if (note['readAt'] == null) {
      try {
        await _shell.markNotificationRead('${note['id']}');
      } catch (e, st) { FlowErrorLog.swallowed('shell', e, st); }
    }
    if ('${note['event']}'.startsWith('access_')) _loadMe();
  }

  Future<void> markAllRead() async {
    try {
      await _shell.markAllNotificationsRead();
    } catch (e, st) { FlowErrorLog.swallowed('shell', e, st); }
    await reload();
  }

  Future<void> logout() => _shell.logout();
}
