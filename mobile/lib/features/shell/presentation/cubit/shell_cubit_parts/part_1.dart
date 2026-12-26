part of '../shell_cubit.dart';

class ShellCubit extends Cubit<ShellState> {
  ShellCubit(this._shell, this._profile) : super(const ShellState()) {
    _loadMe();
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
  late final StreamSubscription<void> _pings;

  @override
  Future<void> close() async {
    await _pings.cancel();
    return super.close();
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
    } catch (e, st) {
      FlowErrorLog.swallowed('shell', e, st);
    }
    try {
      final types = await _shell.documentTypes();
      if (!isClosed) emit(state.copy(types: types));
    } catch (e, st) {
      FlowErrorLog.swallowed('shell', e, st);
    }
    await _loadCounts();
  }

  Future<void> reloadMe() => _loadMe();

  Future<void> _loadCounts() async {
    final eff = state.effective;
    final counts = await _shell.counts(
      approver: state.approver,
      manageRequests:
          eff['manageAccess'] == true || eff['manageUserRoles'] == true,
    );
    if (!isClosed) emit(state.copy(counts: counts));
  }

  /// Shows [view]. Leaving a view clears the search and the filters, the way the web resets its list.
  Future<void> open(
    ShellView view, {
    String? query,
    String? status,
    String? type,
    String? sort,
    Map<String, String>? filters,
  }) async {
    final same = view == state.view;
    final q = same ? (query ?? state.query) : (query ?? '');
    final st = same ? (status ?? state.status) : (status ?? '');
    final ty = same ? (type ?? state.type) : (type ?? '');
    final so = same ? (sort ?? state.sort) : (sort ?? '');
    final fi = same
        ? (filters ?? state.filters)
        : (filters ?? const <String, String>{});
    emit(
      ShellState(
        view: view,
        me: state.me,
        types: state.types,
        counts: state.counts,
        items: view == ShellView.home
            ? const ResourceLoaded(<JsonMap>[])
            : const ResourceLoading(),
        query: q,
        status: st,
        type: ty,
        sort: so,
        filters: fi,
        savedFilters: state.savedFilters,
        directory: state.directory,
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

  Future<void> search(String text) => open(state.view, query: text.trim());

  /// One filter at a time, each re-reading the list with the others kept, like the web's filter bar.
  Future<void> filter({String? status, String? type, String? sort}) =>
      open(state.view, status: status, type: type, sort: sort);

  /// The filter sheet's set, applied whole.
  Future<void> applyFilters(Map<String, String> filters) => open(
    state.view,
    filters: {
      for (final e in filters.entries)
        if (extraFilterKeys.contains(e.key) && e.value.isNotEmpty)
          e.key: e.value,
    },
  );

  Future<void> clearFilters() => open(
    state.view,
    query: '',
    status: '',
    type: '',
    sort: '',
    filters: const {},
  );

  /// Saved filters and the directory, read when the filter sheet opens. Either failing
  /// leaves the sheet usable with what it has.
  Future<void> loadFilterSheet() async {
    try {
      final saved = await _shell.savedFilters();
      if (!isClosed) emit(state.copy(savedFilters: saved));
    } catch (_) {}
    try {
      final directory = await _shell.directory();
      if (!isClosed) emit(state.copy(directory: directory));
    } catch (_) {}
  }

  /// Applies a saved filter whole: search, status, type, sort and the extra set.
  Future<void> applySavedFilter(JsonMap saved) {
    final params = ((saved['params'] as Map<String, dynamic>?) ?? const {}).map(
      (k, v) => MapEntry(k, '$v'),
    );
    return open(
      state.view,
      query: params['q'] ?? '',
      status: params['status'] ?? '',
      type: params['type'] ?? '',
      sort: params['sort'] ?? '',
      filters: {
        for (final k in extraFilterKeys)
          if ((params[k] ?? '').isNotEmpty) k: params[k]!,
      },
    );
  }

  Future<void> _savedChanged(Future<void> Function() job) async {
    await job();
    await loadFilterSheet();
  }

  Future<void> saveCurrentFilter(String name) => _savedChanged(
    () => _shell.createSavedFilter(name.trim(), state.currentParams),
  );
  Future<void> renameSavedFilter(String id, String name) =>
      _savedChanged(() => _shell.updateSavedFilter(id, name: name.trim()));
  Future<void> updateSavedFilterToCurrent(String id) => _savedChanged(
    () => _shell.updateSavedFilter(id, params: state.currentParams),
  );
  Future<void> shareSavedFilter(String id, Map<String, String> body) =>
      _savedChanged(() => _shell.shareSavedFilter(id, body));
  Future<void> unshareSavedFilter(String id, String shareId) =>
      _savedChanged(() => _shell.unshareSavedFilter(id, shareId));
  Future<void> deleteSavedFilter(String id) =>
      _savedChanged(() => _shell.deleteSavedFilter(id));

  Future<void> openNotification(JsonMap note) async {
    if (note['readAt'] == null) {
      try {
        await _shell.markNotificationRead('${note['id']}');
      } catch (e, st) {
        FlowErrorLog.swallowed('shell', e, st);
      }
    }
    if ('${note['event']}'.startsWith('access_')) _loadMe();
  }

  Future<void> markAllRead() async {
    try {
      await _shell.markAllNotificationsRead();
    } catch (e, st) {
      FlowErrorLog.swallowed('shell', e, st);
    }
    await reload();
  }

  Future<void> logout() => _shell.logout();
}
