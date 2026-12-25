// The State mounted guard lives in the State class (_isMounted); the analyzer cannot see it from this extension part.
// ignore_for_file: use_build_context_synchronously
part of '../shell_screen.dart';

extension _ShellViewStateParts3 on _ShellViewState {
  void _openDoc(String id) =>
      Navigator.of(context)
          .push(flowRoute((_) => DocumentScreen(id: id)))
          .then((_) => _reload());

  Future<void> _openNote(Map<String, dynamic> n) async {
    await _cubit.openNotification(n);
    if (!_isMounted) return;
    // A granted role/capability notification opens the Guide, where the new
    // grant is explained step by step.
    final payload = n['payload'];
    if (payload is Map && payload['kind'] == 'role_guide') {
      await Navigator.of(context).push(flowRoute((_) => const GuideScreen()));
      _guideCheckedFor = null;
      _reload();
      return;
    }
    final doc = n['documentId'];
    if (doc is String) {
      _openDoc(doc);
    } else {
      _reload();
    }
  }
}
