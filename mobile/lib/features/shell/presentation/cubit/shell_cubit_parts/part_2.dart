part of '../shell_cubit.dart';

extension ShellCubitSavedActions on ShellCubit {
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

  Future<void> openNotification(PayloadDto note) async {
    if (!note.hasValue('readAt')) {
      try {
        await _shell.markNotificationRead('${note.value('id')}');
      } catch (e, st) {
        FlowErrorLog.swallowed('shell', e, st);
      }
    }
    if ('${note.value('event')}'.startsWith('access_')) _loadMe();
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
