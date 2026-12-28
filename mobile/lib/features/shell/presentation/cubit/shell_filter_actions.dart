import 'dart:async';

import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/features/shell/domain/entities/document_filter_params.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_state.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_notification_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_saved_filter_dto.dart';

/// Opens a shell list with the given search and filters.
typedef ShellOpenView = Future<void> Function(
  ShellView view, {
  String? query,
  String? status,
  String? type,
  String? sort,
  DocumentFilterParams? filters,
});

/// The filter, saved-filter and notification writes of the shell, kept
/// out of the cubit so each file stays one job. Every saved-filter
/// change re-reads the sheet's lists, so the sheet never shows a stale
/// row.
class ShellFilterActions {
  const ShellFilterActions({
    required this._shell,
    required this._state,
    required this._update,
    required this._openView,
    required this._reloadMe,
  });

  final ShellRepository _shell;
  final ShellState Function() _state;
  final void Function(ShellState Function(ShellState)) _update;
  final ShellOpenView _openView;
  final Future<void> Function() _reloadMe;

  Future<void> search(String text) =>
      _openView(_state().view, query: text.trim());

  /// One filter at a time, each re-reading the list with the others
  /// kept, like the web's filter bar.
  Future<void> filter({String? status, String? type, String? sort}) =>
      _openView(_state().view, status: status, type: type, sort: sort);

  /// The filter sheet's set, applied whole.
  Future<void> applyFilters(DocumentFilterParams filters) =>
      _openView(_state().view, filters: ShellState.extraFilters(filters));

  Future<void> clearFilters() => _openView(
    _state().view,
    query: '',
    status: '',
    type: '',
    sort: '',
    filters: const DocumentFilterParams.empty(),
  );

  /// Saved filters and the directory, read when the filter sheet opens.
  /// Either failing leaves the sheet usable with what it has.
  Future<void> loadFilterSheet() async {
    await _optional(() async {
      final saved = await _shell.savedFilters();
      _update((state) => state.copy(savedFilters: saved));
    });
    await _optional(() async {
      final directory = await _shell.directory();
      _update((state) => state.copy(directory: directory));
    });
  }

  /// Applies a saved filter whole: search, status, type, sort and the
  /// extra set.
  Future<void> applySavedFilter(ShellSavedFilterDto saved) {
    final params = saved.params;
    return _openView(
      _state().view,
      query: params.query,
      status: params.status,
      type: params.type,
      sort: params.sort,
      filters: params.filters,
    );
  }

  Future<void> _optional(Future<void> Function() job) async {
    try {
      await job();
    } catch (e, st) {
      FlowErrorLog.swallowed('shell', e, st);
    }
  }

  Future<void> _savedChanged(Future<void> Function() job) async {
    await job();
    await loadFilterSheet();
  }

  Future<void> saveCurrentFilter(String name) => _savedChanged(
    () => _shell.createSavedFilter(name.trim(), _state().currentParams),
  );

  Future<void> renameSavedFilter(String id, String name) =>
      _savedChanged(() => _shell.updateSavedFilter(id, name: name.trim()));

  Future<void> updateSavedFilterToCurrent(String id) => _savedChanged(
    () => _shell.updateSavedFilter(id, params: _state().currentParams),
  );

  Future<void> shareSavedFilter(String id, ShellFilterShareRequestDto share) =>
      _savedChanged(() => _shell.shareSavedFilter(id, share));

  Future<void> unshareSavedFilter(String id, String shareId) =>
      _savedChanged(() => _shell.unshareSavedFilter(id, shareId));

  Future<void> deleteSavedFilter(String id) =>
      _savedChanged(() => _shell.deleteSavedFilter(id));

  Future<void> openNotification(ShellNotificationDto note) async {
    if (note.unread) {
      try {
        await _shell.markNotificationRead(note.id);
      } catch (e, st) {
        FlowErrorLog.swallowed('shell', e, st);
      }
    }
    if (note.event.startsWith('access_')) {
      unawaited(_reloadMe());
    }
  }

  Future<void> markAllRead() async {
    try {
      await _shell.markAllNotificationsRead();
    } catch (e, st) {
      FlowErrorLog.swallowed('shell', e, st);
    }
    await _openView(_state().view);
  }

  /// Approve/return from the notification row (#36), then re-read the list
  /// so the decided notice loses its buttons.
  Future<bool> actOnNotification(
    ShellNotificationDto note,
    String action, {
    String? comment,
  }) async {
    final version = note.documentVersion;
    if (version == null) return false;
    try {
      await _shell.actOnNotification(
        note.id,
        action: action,
        version: version,
        comment: comment,
      );
      await _openView(_state().view);
      return true;
    } catch (_) {
      await _openView(_state().view);
      return false;
    }
  }
}
