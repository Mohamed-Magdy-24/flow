import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flutter_bloc/flutter_bloc.dart';

import 'dart:typed_data';

import 'package:file_picker/file_picker.dart' as fp;

import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/collaboration_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// Capability-gated actions. Every widget here is only built when the account holds the capability
/// (`/me` effective map); the server enforces each one again.

/// Bottom sheet that lists the staff directory and returns the chosen user id.
Future<String?> pickPerson(BuildContext context, {String? title}) {
  final t = context.read<LocaleCubit>().state;
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Palette.surface,
    builder: (_) => BlocProvider(
      create: (context) => ResourceCubit<List<JsonMap>>(context.read<CollaborationRepository>().directory),
      child: _PersonSheet(title: title ?? t('g.choose')),
    ),
  );
}

class _PersonSheet extends StatefulWidget {
  const _PersonSheet({required this.title});
  final String title;
  @override
  State<_PersonSheet> createState() => _PersonSheetState();
}

class _PersonSheetState extends State<_PersonSheet> {
  final _q = TextEditingController();
  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Padding(
      padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
      child: SizedBox(
        // 460 on a tall phone; on a short screen or with the keyboard up the
        // sheet shrinks and its list scrolls instead of overflowing.
        height: () {
          final screen = MediaQuery.sizeOf(context).height;
          final keyboard = MediaQuery.of(context).viewInsets.bottom;
          // 460 on a tall phone; never taller than the space actually left
          // above the keyboard, even on a short landscape screen.
          final available = screen - keyboard - Tk.s4 * 2;
          return (screen * 0.85 - keyboard).clamp(0.0, 460.0).clamp(0.0, available < 0 ? 0.0 : available);
        }(),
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
            child: BlocBuilder<ResourceCubit<List<JsonMap>>, ResourceState<List<JsonMap>>>(
              builder: (context, state) {
                if (state is ResourceLoading<List<JsonMap>>) return const FlowCard(child: Center(child: FlowLoading(size: 64)));
                if (state is ResourceFailed<List<JsonMap>>) return Text(state.failure.sentence(t), style: flowText(Tk.tSm, color: Palette.muted));
                final q = _q.text.trim().toLowerCase();
                final rows = (state as ResourceLoaded<List<JsonMap>>).data.where((u) => q.isEmpty || '${u['fullName']}'.toLowerCase().contains(q)).toList();
                return ListView(children: [
                  for (final u in rows)
                    Padding(
                      padding: const EdgeInsets.only(bottom: Tk.s2),
                      child: FlowCard(
                        padding: const EdgeInsets.all(Tk.s3),
                        onTap: () => Navigator.pop(context, '${u['id']}'),
                        child: Row(children: [
                          Icon(LucideIcons.user, size: 16, color: Palette.muted),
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
            if (body != null) Padding(padding: const EdgeInsets.only(bottom: Tk.s3), child: Text(body, style: flowText(Tk.tSm, color: Palette.muted, height: 1.5))),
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
      title: Row(children: [Icon(icon, size: 18, color: danger ? Palette.danger : Palette.text), const SizedBox(width: Tk.s2), Expanded(child: Text(title, style: flowText(Tk.tLg, w: FontWeight.w600)))]),
      content: SingleChildScrollView(child: Text(body, style: flowText(Tk.tSm, color: Palette.muted, height: 1.5))),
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
            Icon(icon, size: 18, color: danger ? Palette.danger : Palette.text),
            const SizedBox(width: Tk.s3),
            Expanded(child: Text(label, style: flowText(Tk.tSm, w: FontWeight.w500, color: danger ? Palette.danger : Palette.text))),
            Icon(LucideIcons.chevronRight, size: 16, color: Palette.subtle),
          ]),
        ),
      );
}

/// Zip of all attachments, shown with files.downloadBulk.
Future<void> downloadZip(BuildContext context, String docId, String number) async {
  final docs = context.read<DocumentRepository>();
  final notice = context.read<NoticeCubit>();
  try {
    final bytes = await docs.attachmentsZip(docId);
    try {
      await fp.FilePicker.saveFile(fileName: '$number.zip', bytes: Uint8List.fromList(bytes));
    } catch (_) {}
  } catch (e) {
    notice.fail(e);
  }
}

/// Transitional: shows an already localized message. Screens still on the old structure use it until they move to NoticeCubit.
void gToast(BuildContext c, String m) => ScaffoldMessenger.of(c).showSnackBar(SnackBar(content: Text(m)));

/// Announcement (communication.announce).
Future<void> announceSheet(BuildContext context) async {
  final t = context.read<LocaleCubit>().state;
  final collab = context.read<CollaborationCubit>();
  final r = await askFields(context, t, icon: LucideIcons.megaphone, title: t('g.announceTitle'), labels: [t('g.announceSubject'), t('g.note')]);
  if (r == null) return;
  await collab.announce(r[0], r[1]);
}

/// Ask a delegation manager for a delegation (delegations.selfRequest).
Future<void> delegationRequest(BuildContext context) async {
  final t = context.read<LocaleCubit>().state;
  final collab = context.read<CollaborationCubit>();
  final r = await askFields(context, t, icon: LucideIcons.userCheck, title: t('g.requestDelegation'), body: t('g.requestDelegationBody'), labels: [t('g.note')]);
  if (r == null) return;
  await collab.requestDelegation(r[0]);
}

/// The account's own audit trail (security.ownAudit).
class MyActivityScreen extends StatelessWidget {
  const MyActivityScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => ResourceCubit<List<JsonMap>>(context.read<CollaborationRepository>().myActivity),
        child: const _MyActivityView(),
      );
}

/// The audit log's own words, resolved the way the settings log resolves them: an action or an entity
/// with a label reads as a sentence, and a code with none keeps the code rather than a blank. This screen
/// printed the code straight from the row, so an automation entry read `publish` on an Arabic page while
/// the same entry in settings read its sentence.
String _auditName(String Function(String) t, String prefix, String key) {
  if (key.isEmpty) return '';
  final v = t('$prefix.$key');
  return v == '$prefix.$key' ? key : v;
}

class _MyActivityView extends StatelessWidget {
  const _MyActivityView();
  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: FlowTopBar(leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).pop())),
      body: BlocBuilder<ResourceCubit<List<JsonMap>>, ResourceState<List<JsonMap>>>(
        builder: (context, state) {
          final rows = state is ResourceLoaded<List<JsonMap>> ? state.data : const <JsonMap>[];
          return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
            Text(t('g.activityTitle'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
            const SizedBox(height: Tk.s2),
            Text(t('g.activitySubtitle'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
            const SizedBox(height: Tk.s4),
            if (state is ResourceLoading<List<JsonMap>>) const FlowCard(child: Center(child: FlowLoading(size: 64)))
            else if (state is ResourceFailed<List<JsonMap>>) FlowCard(child: Text(state.failure.sentence(t), style: flowText(Tk.tSm, color: Palette.muted))),
            for (final r in rows)
              Padding(
                padding: const EdgeInsets.only(bottom: Tk.s2),
                child: FlowCard(
                  padding: const EdgeInsets.all(Tk.s4),
                  child: Row(children: [
                    Icon(LucideIcons.history, size: 16, color: Palette.muted),
                    const SizedBox(width: Tk.s3),
                    Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(_auditName(t.call, 'audit.action', '${r['action']}'), style: flowText(Tk.tSm, w: FontWeight.w600)),
                      Text('${_auditName(t.call, 'audit.entity', '${r['entity'] ?? ''}')} · ${'${r['at']}'.split('T').first}', style: flowText(Tk.tXs, color: Palette.muted)),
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
