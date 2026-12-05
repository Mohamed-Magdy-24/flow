import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'screens.dart';
import 'strings.dart';
import 'theme.dart';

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
            if (doc != null) Text(doc, textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Tk.subtle)),
            const SizedBox(height: Tk.s1),
            Text(last ?? t('noMessages'), maxLines: 2, overflow: TextOverflow.ellipsis, style: flowText(Tk.tSm, color: unread > 0 ? Tk.text : Tk.muted, w: unread > 0 ? FontWeight.w600 : FontWeight.w400, height: 1.5)),
          ]),
        ),
        if (unread > 0) FlowBadge(t('unreadN').replaceAll('{count}', '$unread'), tone: Tone.info),
      ]),
    );
  }
}

/// Picks someone from the people the server lets this account message, then opens the conversation.
Future<void> startConversation(BuildContext context, Session session, {VoidCallback? onDone}) async {
  final t = session.strings;
  List<dynamic> contacts;
  try {
    contacts = (await session.api.getMap('/dm/contacts'))['items'] as List<dynamic>;
  } catch (e) {
    if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(failureText(t, e))));
    return;
  }
  if (!context.mounted) return;
  final picked = await showModalBottomSheet<Map<String, dynamic>>(
    context: context,
    backgroundColor: Tk.surface,
    isScrollControlled: true,
    builder: (_) => _ContactSheet(contacts: contacts.cast<Map<String, dynamic>>(), t: t),
  );
  if (picked == null || !context.mounted) return;
  try {
    final c = await session.api.postMap('/dm/conversations', {'userId': picked['id']});
    if (!context.mounted) return;
    await Navigator.of(context).push(flowRoute((_) => ThreadScreen(session: session, id: c['id'] as String, peer: '${picked['full_name']}')));
    onDone?.call();
  } catch (e) {
    if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(failureText(t, e))));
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
        height: 420,
        child: Column(children: [
          FlowField(label: t('searchPeople'), controller: _q, rtlAware: true, onChanged: (_) => setState(() {})),
          const SizedBox(height: Tk.s3),
          Expanded(
            child: shown.isEmpty
                ? Center(child: Text(t('noMatches'), style: flowText(Tk.tSm, color: Tk.muted)))
                : ListView(children: [
                    for (final c in shown)
                      ListTile(
                        title: Text('${c['full_name']}', style: flowText(Tk.tMd, w: FontWeight.w600)),
                        subtitle: Text(((c['roles'] as List<dynamic>?) ?? const []).map((r) => t('role.$r')).join(' · '), style: flowText(Tk.tXs, color: Tk.muted)),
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
class ThreadScreen extends StatefulWidget {
  const ThreadScreen({super.key, required this.session, required this.id, required this.peer});
  final Session session;
  final String id;
  final String peer;
  @override
  State<ThreadScreen> createState() => _ThreadScreenState();
}

class _ThreadScreenState extends State<ThreadScreen> {
  final _text = TextEditingController();
  late Future<Map<String, dynamic>> _msgs = _load();
  String? _me;
  bool _sending = false;
  String? _error;

  Future<Map<String, dynamic>> _load() async {
    try { _me = (await widget.session.api.getMap('/me'))['id'] as String?; } catch (_) {}
    final m = await widget.session.api.getMap('/dm/conversations/${widget.id}/messages');
    try { await widget.session.api.post('/dm/conversations/${widget.id}/read', {}); } catch (_) {}
    return m;
  }

  Future<void> _send() async {
    final body = _text.text.trim();
    if (body.isEmpty || _sending) return;
    setState(() { _sending = true; _error = null; });
    try {
      await widget.session.api.postMap('/dm/conversations/${widget.id}/messages', {'body': body});
      _text.clear();
      setState(() => _msgs = _load());
    } catch (e) {
      setState(() => _error = failureText(widget.session.strings, e));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.session.strings;
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).pop()),
        actions: [Padding(padding: const EdgeInsets.only(left: Tk.s2, right: Tk.s2), child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 220), child: Text(widget.peer, maxLines: 1, overflow: TextOverflow.ellipsis, style: flowText(Tk.tMd, w: FontWeight.w600))))],
      ),
      body: Column(children: [
        Expanded(
          child: FutureBuilder<Map<String, dynamic>>(
            future: _msgs,
            builder: (context, snap) {
              if (snap.connectionState != ConnectionState.done) return const Center(child: CircularProgressIndicator());
              if (snap.hasError) return Center(child: Text(failureText(t, snap.error!), style: flowText(Tk.tSm, color: Tk.muted)));
              final items = (snap.data!['items'] as List<dynamic>).cast<Map<String, dynamic>>();
              if (items.isEmpty) return Center(child: Text(t('noMessages'), style: flowText(Tk.tSm, color: Tk.muted)));
              return ListView(padding: const EdgeInsets.all(Tk.s4), children: [
                for (final m in items)
                  Align(
                    alignment: m['sender_id'] == _me ? AlignmentDirectional.centerEnd : AlignmentDirectional.centerStart,
                    child: Container(
                      margin: const EdgeInsets.only(bottom: Tk.s2),
                      padding: const EdgeInsets.symmetric(horizontal: Tk.s3, vertical: Tk.s2),
                      constraints: const BoxConstraints(maxWidth: 300),
                      decoration: BoxDecoration(color: m['sender_id'] == _me ? Tk.inverseBg : Tk.surface, borderRadius: BorderRadius.circular(Tk.rMd), border: Border.all(color: Tk.border)),
                      child: Text('${m['body']}', style: flowText(Tk.tSm, color: m['sender_id'] == _me ? Tk.inverseText : Tk.text, height: 1.5)),
                    ),
                  ),
              ]);
            },
          ),
        ),
        if (_error != null) Padding(padding: const EdgeInsets.symmetric(horizontal: Tk.s4), child: Text(_error!, style: flowText(Tk.tSm, color: Tk.danger))),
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
