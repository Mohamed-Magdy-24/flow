part of '../messages_screens.dart';

/// Picks someone from the people the server lets this account message, then opens the conversation.
Future<void> startConversation(
  BuildContext context, {
  VoidCallback? onDone,
}) async {
  final t = context.read<LocaleCubit>().state;
  final notice = context.read<NoticeCubit>();
  final contacts = ContactsCubit(context.read<MessagingRepository>());
  try {
    final List<Map<String, dynamic>> people;
    try {
      people = (await contacts.load()).cast<Map<String, dynamic>>();
    } catch (e) {
      notice.fail(e);
      return;
    }
    if (!context.mounted) return;
    final picked = await showModalBottomSheet<Map<String, dynamic>>(
      context: context,
      backgroundColor: Palette.surface,
      isScrollControlled: true,
      builder: (_) => _ContactSheet(contacts: people, t: t),
    );
    if (picked == null || !context.mounted) return;
    try {
      final id = await contacts.open('${picked['id']}');
      if (!context.mounted) return;
      await Navigator.of(context).push(
        flowRoute((_) => ThreadScreen(id: id, peer: '${picked['full_name']}')),
      );
      onDone?.call();
    } catch (e) {
      notice.fail(e);
    }
  } finally {
    await contacts.close();
  }
}
