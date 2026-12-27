// The State mounted guard lives in the State class (_isMounted); the analyzer cannot see it from this extension part.
// ignore_for_file: use_build_context_synchronously
part of '../shell_screen.dart';

extension _ShellViewStateParts3 on _ShellViewState {
  void _openDoc(String id) =>
      Navigator.of(context)
          .push(flowRoute<Object?>((_) => DocumentScreen(id: id)))
          .then((_) => _reload());

  Future<void> _openNote(PayloadDto n) async {
    await _cubit.openNotification(n);
    if (!_isMounted) return;
    // A granted role/capability notification opens the Guide, where the new
    // grant is explained step by step.
    final payload = n.value('payload');
    if (payload is Map && payload.value('kind') == 'role_guide') {
      await context.pushNamed(FlowRoute.guide.name);
      _guideCheckedFor = null;
      _reload();
      return;
    }
    final doc = n.value('documentId');
    if (doc is String) {
      _openDoc(doc);
    } else {
      _reload();
    }
  }
}
