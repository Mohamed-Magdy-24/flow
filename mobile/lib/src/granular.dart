import 'dart:typed_data';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'screens.dart';
import 'strings.dart';
import 'theme.dart';

/// Capability-gated actions. Every widget here is only built when the account holds the capability
/// (`/me` effective map); the server enforces each one again.

void gToast(BuildContext c, String m) => ScaffoldMessenger.of(c).showSnackBar(SnackBar(content: Text(m)));

/// Bottom sheet that lists the staff directory and returns the chosen user id.
Future<String?> pickPerson(BuildContext context, Session s, {String? title}) {
  final t = s.strings;
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Tk.surface,
    builder: (_) => _PersonSheet(session: s, title: title ?? t('g.choose')),
  );
}

class _PersonSheet extends StatefulWidget {
  const _PersonSheet({required this.session, required this.title});
  final Session session;
  final String title;
  @override
  State<_PersonSheet> createState() => _PersonSheetState();
}

class _PersonSheetState extends State<_PersonSheet> {
  late final Future<List<Map<String, dynamic>>> _dir = widget.session.api.getMap('/directory').then((m) => ((m['items'] as List?) ?? const []).cast<Map<String, dynamic>>());
  final _q = TextEditingController();
  @override
  Widget build(BuildContext context) {
    final t = widget.session.strings;
    return Padding(
      padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
      child: SizedBox(
        height: 460,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            const Icon(LucideIcons.users, size: 18),
            const SizedBox(width: Tk.s2),
            Expanded(child: Text(widget.title, style: flowText(Tk.tLg, w: FontWeight.w600))),
          ]),
          const SizedBox(height: Tk.s3),
          FlowField(label: t('search'), controller: _q, rtlAware: true, onChanged: (_) => setState(() {})),
          const SizedBox(height: Tk.s3),
          Expanded(
            child: FutureBuilder<List<Map<String, dynamic>>>(
              future: _dir,
              builder: (context, snap) {
                if (snap.connectionState != ConnectionState.done) return const FlowCard(child: Skeleton());
                if (snap.hasError) return Text(failureText(t, snap.error!), style: flowText(Tk.tSm, color: Tk.muted));
                final q = _q.text.trim().toLowerCase();
                final rows = snap.data!.where((u) => q.isEmpty || '${u['fullName']}'.toLowerCase().contains(q)).toList();
                return ListView(children: [
                  for (final u in rows)
                    Padding(
                      padding: const EdgeInsets.only(bottom: Tk.s2),
                      child: FlowCard(
                        padding: const EdgeInsets.all(Tk.s3),
                        onTap: () => Navigator.pop(context, '${u['id']}'),
                        child: Row(children: [
                          const Icon(LucideIcons.user, size: 16, color: Tk.muted),
                          const SizedBox(width: Tk.s3),
                          Expanded(child: Text(Strings.iso('${u['fullName']}'), style: flowText(Tk.tSm))),
                        ]),
                      ),
                    ),
                ]);
              },
            ),
          ),
        ]),
      ),
    );
  }
}

/// Asks for a block of text (reason, note, announcement). Returns null when cancelled.
Future<List<String>?> askFields(BuildContext context, Strings t, {required IconData icon, required String title, String? body, required List<String> labels, int minLen = 1}) {
  final ctls = [for (final _ in labels) TextEditingController()];
  return showDialog<List<String>>(
    context: context,
    builder: (c) => StatefulBuilder(
      builder: (c, set) => AlertDialog(
        title: Row(children: [Icon(icon, size: 18), const SizedBox(width: Tk.s2), Expanded(child: Text(title, style: flowText(Tk.tLg, w: FontWeight.w600)))]),
        content: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            if (body != null) Padding(padding: const EdgeInsets.only(bottom: Tk.s3), child: Text(body, style: flowText(Tk.tSm, color: Tk.muted, height: 1.5))),
            for (var i = 0; i < labels.length; i++) Padding(padding: const EdgeInsets.only(bottom: Tk.s3), child: FlowField(label: labels[i], controller: ctls[i], rtlAware: true, onChanged: (_) => set(() {}))),
          ]),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c), child: Text(t('cancel'))),
          FilledButton(onPressed: ctls.first.text.trim().length >= minLen ? () => Navigator.pop(c, [for (final x in ctls) x.text.trim()]) : null, child: Text(t('g.send'))),
        ],
      ),
    ),
  );
}

Future<bool> confirmDialog(BuildContext context, Strings t, {required IconData icon, required String title, required String body, bool danger = false}) async {
  final ok = await showDialog<bool>(
    context: context,
    builder: (c) => AlertDialog(
      title: Row(children: [Icon(icon, size: 18, color: danger ? Tk.danger : Tk.text), const SizedBox(width: Tk.s2), Expanded(child: Text(title, style: flowText(Tk.tLg, w: FontWeight.w600)))]),
      content: Text(body, style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
      actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t('cancel'))), FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(t('g.done')))],
    ),
  );
  return ok == true;
}

/// One tappable action row inside a card: icon, label, chevron.
class ActionTile extends StatelessWidget {
  const ActionTile({super.key, required this.icon, required this.label, required this.onTap, this.danger = false});
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final bool danger;
  @override
  Widget build(BuildContext context) => InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(Tk.rMd),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: Tk.s3),
          child: Row(children: [
            Icon(icon, size: 18, color: danger ? Tk.danger : Tk.text),
            const SizedBox(width: Tk.s3),
            Expanded(child: Text(label, style: flowText(Tk.tSm, w: FontWeight.w500, color: danger ? Tk.danger : Tk.text))),
            const Icon(LucideIcons.chevronRight, size: 16, color: Tk.subtle),
          ]),
        ),
      );
}

/// Zip of all attachments, shown with files.downloadBulk.
Future<void> downloadZip(BuildContext context, Session s, String docId, String number) async {
  final t = s.strings;
  try {
    final bytes = await s.api.download('/documents/$docId/attachments.zip');
    try {
      await fp.FilePicker.saveFile(fileName: '$number.zip', bytes: Uint8List.fromList(bytes));
    } catch (_) {}
  } catch (e) {
    if (context.mounted) gToast(context, failureText(t, e));
  }
}

/// Announcement (communication.announce).
Future<void> announceSheet(BuildContext context, Session s) async {
  final t = s.strings;
  final r = await askFields(context, t, icon: LucideIcons.megaphone, title: t('g.announceTitle'), labels: [t('g.announceSubject'), t('g.note')]);
  if (r == null || !context.mounted) return;
  try {
    final res = await s.api.postMap('/announce', {'title': r[0], 'body': r[1].isEmpty ? r[0] : r[1]});
    if (context.mounted) gToast(context, t('g.announced').replaceAll('{count}', '${res['sent'] ?? 0}'));
  } catch (e) {
    if (context.mounted) gToast(context, failureText(t, e));
  }
}

/// Ask a delegation manager for a delegation (delegations.selfRequest).
Future<void> delegationRequest(BuildContext context, Session s) async {
  final t = s.strings;
  final r = await askFields(context, t, icon: LucideIcons.userCheck, title: t('g.requestDelegation'), body: t('g.requestDelegationBody'), labels: [t('g.note')]);
  if (r == null || !context.mounted) return;
  try {
    await s.api.post('/delegations/request', {'note': r[0]});
    if (context.mounted) gToast(context, t('g.requested'));
  } catch (e) {
    if (context.mounted) gToast(context, failureText(t, e));
  }
}

/// The account's own audit trail (security.ownAudit).
class MyActivityScreen extends StatelessWidget {
  const MyActivityScreen({super.key, required this.session});
  final Session session;
  @override
  Widget build(BuildContext context) {
    final t = session.strings;
    return Scaffold(
      appBar: FlowTopBar(leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).pop())),
      body: FutureBuilder<Map<String, dynamic>>(
        future: session.api.getMap('/me/audit'),
        builder: (context, snap) {
          final rows = ((snap.data?['items'] as List?) ?? const []).cast<Map<String, dynamic>>();
          return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
            Text(t('g.activityTitle'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
            const SizedBox(height: Tk.s2),
            Text(t('g.activitySubtitle'), style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
            const SizedBox(height: Tk.s4),
            if (snap.connectionState != ConnectionState.done) const FlowCard(child: Skeleton())
            else if (snap.hasError) FlowCard(child: Text(failureText(t, snap.error!), style: flowText(Tk.tSm, color: Tk.muted))),
            for (final r in rows)
              Padding(
                padding: const EdgeInsets.only(bottom: Tk.s2),
                child: FlowCard(
                  padding: const EdgeInsets.all(Tk.s4),
                  child: Row(children: [
                    const Icon(LucideIcons.history, size: 16, color: Tk.muted),
                    const SizedBox(width: Tk.s3),
                    Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text('${r['action']}', style: flowText(Tk.tSm, w: FontWeight.w600), textDirection: TextDirection.ltr),
                      Text('${r['entity'] ?? ''} · ${'${r['at']}'.split('T').first}', style: flowText(Tk.tXs, color: Tk.muted), textDirection: TextDirection.ltr),
                    ])),
                  ]),
                ),
              ),
          ]);
        },
      ),
    );
  }
}
