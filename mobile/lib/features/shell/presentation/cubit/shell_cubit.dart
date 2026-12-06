import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

class ShellState {
  const ShellState({this.view = ShellView.home, this.me, this.types = const [], this.counts = const ShellCounts(), this.items = const ResourceLoading(), this.query = ''});
  final ShellView view;
  final JsonMap? me;
  final List<JsonMap> types;
  final ShellCounts counts;
  final ResourceState<List<JsonMap>> items;
  final String query;

  JsonMap get effective => (me?['effective'] as Map<String, dynamic>?) ?? const {};
  bool get approver => ((me?['roles'] as List<dynamic>?) ?? const []).any((r) => r != 'standard_user');
  List<JsonMap> get sites => ((me?['sites'] as List<dynamic>?) ?? const []).cast<JsonMap>();

  ShellState copy({ShellView? view, JsonMap? me, List<JsonMap>? types, ShellCounts? counts, ResourceState<List<JsonMap>>? items, String? query}) =>
      ShellState(view: view ?? this.view, me: me ?? this.me, types: types ?? this.types, counts: counts ?? this.counts, items: items ?? this.items, query: query ?? this.query);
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
    } catch (_) {}
    try {
      final types = await _shell.documentTypes();
      if (!isClosed) emit(state.copy(types: types));
    } catch (_) {}
    await _loadCounts();
  }

  Future<void> reloadMe() => _loadMe();

  Future<void> _loadCounts() async {
    final eff = state.effective;
    final counts = await _shell.counts(approver: state.approver, manageRequests: eff['manageAccess'] == true || eff['manageUserRoles'] == true);
    if (!isClosed) emit(state.copy(counts: counts));
  }

  /// Shows [view]. Leaving a view clears the search.
  Future<void> open(ShellView view, {String? query}) async {
    final q = view == state.view ? (query ?? state.query) : (query ?? '');
    emit(ShellState(view: view, me: state.me, types: state.types, counts: state.counts, items: view == ShellView.home ? const ResourceLoaded(<JsonMap>[]) : const ResourceLoading(), query: q));
    _loadCounts();
    if (view == ShellView.home) return;
    try {
      final items = await _shell.list(view, query: q);
      if (!isClosed && state.view == view && state.query == q) emit(state.copy(items: ResourceLoaded(items)));
    } catch (e) {
      if (!isClosed && state.view == view) emit(state.copy(items: ResourceFailed(Failure.from(e))));
    }
  }

  Future<void> reload() => open(state.view);

  Future<void> search(String text) => open(state.view, query: text.trim());

  Future<void> openNotification(JsonMap note) async {
    if (note['readAt'] == null) {
      try {
        await _shell.markNotificationRead('${note['id']}');
      } catch (_) {}
    }
    if ('${note['event']}'.startsWith('access_')) _loadMe();
  }

  Future<void> markAllRead() async {
    try {
      await _shell.markAllNotificationsRead();
    } catch (_) {}
    await reload();
  }

  Future<void> logout() => _shell.logout();
}
