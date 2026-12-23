import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/features/messages/domain/repositories/messaging_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/messages/presentation/cubit/contacts_cubit.dart';
import 'package:flow_mobile/features/messages/presentation/cubit/thread_cubit.dart';

/// One conversation row, as the web inbox shows it: the other person, the last message, an unread count.
class ConversationCard extends StatelessWidget {
  const ConversationCard({super.key, required this.conv, required this.t, required this.onTap});
  final Map<String, dynamic> conv;
  final Strings t;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final unread = (conv['unread'] as num?)?.toInt() ?? 0;
    final last = conv['last_body'] as String?;
    final doc = conv['document_number'] as String?;
    return FlowCard(
      onTap: onTap,
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('${conv['peer_name']}', style: flowText(Tk.tMd, w: FontWeight.w600)),
            if (doc != null) Text(doc, textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Palette.subtle)),
            const SizedBox(height: Tk.s1),
            Text(last ?? t('noMessages'), maxLines: 2, overflow: TextOverflow.ellipsis, style: flowText(Tk.tSm, color: unread > 0 ? Palette.text : Palette.muted, w: unread > 0 ? FontWeight.w600 : FontWeight.w400, height: 1.5)),
          ]),
        ),
        if (unread > 0) FlowBadge(t('unreadN').replaceAll('{count}', '$unread'), tone: Tone.info),
      ]),
    );
  }
}

/// Picks someone from the people the server lets this account message, then opens the conversation.
Future<void> startConversation(BuildContext context, {VoidCallback? onDone}) async {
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
      await Navigator.of(context).push(flowRoute((_) => ThreadScreen(id: id, peer: '${picked['full_name']}')));
      onDone?.call();
    } catch (e) {
      notice.fail(e);
    }
  } finally {
    await contacts.close();
  }
}

class _ContactSheet extends StatefulWidget {
  const _ContactSheet({required this.contacts, required this.t});
  final List<Map<String, dynamic>> contacts;
  final Strings t;
  @override
  State<_ContactSheet> createState() => _ContactSheetState();
}

class _ContactSheetState extends State<_ContactSheet> {
  final _q = TextEditingController();
  @override
  Widget build(BuildContext context) {
    final t = widget.t;
    final q = _q.text.trim().toLowerCase();
    final shown = widget.contacts.where((c) => q.isEmpty || '${c['full_name']}'.toLowerCase().contains(q)).toList();
    return Padding(
      padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
      child: SizedBox(
        // 420 on a tall phone; shrinks above the keyboard / on a short
        // screen and its list scrolls instead of overflowing.
        height: () {
          final screen = MediaQuery.sizeOf(context).height;
          final keyboard = MediaQuery.of(context).viewInsets.bottom;
          final available = screen - keyboard - Tk.s4 * 2;
          return (screen * 0.85 - keyboard).clamp(0.0, 420.0).clamp(0.0, available < 0 ? 0.0 : available);
        }(),
        child: Column(children: [
          FlowField(label: t('searchPeople'), controller: _q, rtlAware: true, onChanged: (_) => setState(() {})),
          const SizedBox(height: Tk.s3),
          Expanded(
            child: shown.isEmpty
                ? Center(child: Text(t('noMatches'), style: flowText(Tk.tSm, color: Palette.muted)))
                : ListView(children: [
                    for (final c in shown)
                      ListTile(
                        title: Text('${c['full_name']}', style: flowText(Tk.tMd, w: FontWeight.w600)),
                        subtitle: Text(((c['roles'] as List<dynamic>?) ?? const []).map((r) => t('roles.$r')).join(' · '), style: flowText(Tk.tXs, color: Palette.muted)),
                        onTap: () => Navigator.of(context).pop(c),
                      ),
                  ]),
          ),
        ]),
      ),
    );
  }
}

/// A direct-message conversation: messages oldest first, a composer, marked read on open.
class ThreadScreen extends StatelessWidget {
  const ThreadScreen({super.key, required this.id, required this.peer});
  final String id;
  final String peer;

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => ThreadCubit(context.read<MessagingRepository>(), context.read<ProfileRepository>(), id),
        child: _ThreadView(peer: peer),
      );
}

class _ThreadView extends StatefulWidget {
  const _ThreadView({required this.peer});
  final String peer;
  @override
  State<_ThreadView> createState() => _ThreadViewState();
}

class _ThreadViewState extends State<_ThreadView> {
  final _text = TextEditingController();

  Future<void> _send() async {
    if (await context.read<ThreadCubit>().send(_text.text)) _text.clear();
  }

  @override
  Widget build(BuildContext context) => BlocBuilder<ThreadCubit, ThreadState>(builder: (context, state) => _page(context, state));

  Widget _page(BuildContext context, ThreadState state) {
    final t = context.watch<LocaleCubit>().state;
    final data = state.data;
    final me = data is ResourceLoaded<ThreadData> ? data.data.myId : null;
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).pop()),
        actions: [Padding(padding: const EdgeInsets.only(left: Tk.s2, right: Tk.s2), child: ConstrainedBox(constraints: BoxConstraints(maxWidth: (MediaQuery.sizeOf(context).width * 0.55).clamp(96.0, 320.0)), child: Text(widget.peer, maxLines: 1, overflow: TextOverflow.ellipsis, style: flowText(Tk.tMd, w: FontWeight.w600))))],
      ),
      body: Column(children: [
        Expanded(
          child: Builder(
            builder: (context) {
              if (data is ResourceLoading<ThreadData>) return const Center(child: FlowLoading(size: 64));
              if (data is ResourceFailed<ThreadData>) return Center(child: Text(data.failure.sentence(t), style: flowText(Tk.tSm, color: Palette.muted)));
              final items = (data as ResourceLoaded<ThreadData>).data.messages;
              if (items.isEmpty) return Center(child: Text(t('noMessages'), style: flowText(Tk.tSm, color: Palette.muted)));
              return ListView(padding: const EdgeInsets.all(Tk.s4), children: [
                for (final m in items)
                  Align(
                    alignment: m['sender_id'] == me ? AlignmentDirectional.centerEnd : AlignmentDirectional.centerStart,
                    child: Container(
                      margin: const EdgeInsets.only(bottom: Tk.s2),
                      padding: const EdgeInsets.symmetric(horizontal: Tk.s3, vertical: Tk.s2),
                      constraints: BoxConstraints(maxWidth: (MediaQuery.sizeOf(context).width * 0.82).clamp(0.0, 560.0)),
                      decoration: BoxDecoration(color: m['sender_id'] == me ? Palette.inverseBg : Palette.surface, borderRadius: BorderRadius.circular(Tk.rMd), border: Border.all(color: Palette.border)),
                      child: Text('${m['body']}', style: flowText(Tk.tSm, color: m['sender_id'] == me ? Palette.inverseText : Palette.text, height: 1.5)),
                    ),
                  ),
              ]);
            },
          ),
        ),
        if (state.failure != null) Padding(padding: const EdgeInsets.symmetric(horizontal: Tk.s4), child: Text(t(state.failure!.messageKey), style: flowText(Tk.tSm, color: Palette.danger))),
        SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(Tk.s3),
            child: Row(children: [
              Expanded(child: FlowField(label: t('composer'), controller: _text, rtlAware: true, onSubmitted: (_) => _send())),
              const SizedBox(width: Tk.s2),
              RoundIconButton(icon: LucideIcons.send, tooltip: t('send'), onPressed: _send),
            ]),
          ),
        ),
      ]),
    );
  }
}
