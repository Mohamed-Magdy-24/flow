import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';

/// One document: status, where it is now, custody (tracking accounts only) and the actions the server allows.
class DocumentScreen extends StatelessWidget {
  const DocumentScreen({super.key, required this.id});
  final String id;

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => DocumentCubit(context.read<DocumentRepository>(), context.read<ProfileRepository>(), context.read<NoticeCubit>(), id),
        child: const _DocumentView(),
      );
}

class _DocumentView extends StatelessWidget {
  const _DocumentView();

  DocumentCubit _cubit(BuildContext c) => c.read<DocumentCubit>();
  Strings _t(BuildContext c) => c.read<LocaleCubit>().state;

  Future<void> _approve(BuildContext context, Map<String, dynamic> doc) async {
    final t = _t(context);
    final cubit = _cubit(context);
    final ok = await showDialog<bool>(context: context, builder: (c) => AlertDialog(title: Text(t('approveTitle')), content: Text(t('approveBody')), actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t('cancel'))), FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(t('approve')))]));
    if (ok != true) return;
    await cubit.approve(doc['version']);
  }

  Future<void> _forward(BuildContext context) async {
    final t = _t(context);
    final cubit = _cubit(context);
    final id = await pickPerson(context, title: t('g.forwardTitle'));
    if (id == null) return;
    await cubit.forward(id);
  }

  Future<void> _reassign(BuildContext context, Map<String, dynamic> doc) async {
    final t = _t(context);
    final cubit = _cubit(context);
    final id = await pickPerson(context, title: t('g.reassignTitle'));
    if (id == null) return;
    await cubit.reassign(doc['version'], id);
  }

  Future<void> _deleteDraft(BuildContext context, Map<String, dynamic> doc) async {
    final t = _t(context);
    final cubit = _cubit(context);
    if (!await confirmDialog(context, t, icon: LucideIcons.trash2, title: t('g.deleteTitle'), body: t('g.deleteBody'), danger: true)) return;
    if (await cubit.deleteDraft(doc['version']) && context.mounted) Navigator.of(context).pop();
  }

  Future<void> _breakGlass(BuildContext context) async {
    final t = _t(context);
    final cubit = _cubit(context);
    final r = await askFields(context, t, icon: LucideIcons.triangleAlert, title: t('g.glassTitle'), body: t('g.glassBody'), labels: ['${t('g.reason')} (${t('g.reasonHint')})'], minLen: 10);
    if (r == null) return;
    await cubit.breakGlass(r[0]);
  }

  Future<void> _transfer(BuildContext context) async {
    final t = _t(context);
    final cubit = _cubit(context);
    final id = await pickPerson(context, title: t('g.transferTitle'));
    if (id == null) return;
    await cubit.transfer(id);
  }

  String _holders(List<dynamic> holders, Strings t) => holders
      .map((h) {
        final m = h as Map<String, dynamic>;
        final name = Strings.iso(m['name'] as String);
        final on = m['onBehalfOfName'] as String?;
        return on == null ? name : '$name (${t('onBehalf')} ${Strings.iso(on)})';
      })
      .join(t.isAr ? '، ' : ', ');

  /// Records who holds the paper original and where it is. tracking.paper accounts only; the server enforces it too.
  Future<void> _editPaper(BuildContext context, Map<String, dynamic> paper) async {
    final t = _t(context);
    final cubit = _cubit(context);
    final holder = TextEditingController(text: '${paper['holder'] ?? ''}');
    final location = TextEditingController(text: '${paper['location'] ?? ''}');
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(t('paperTitle')),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          FlowField(label: t('paperHolder'), controller: holder, rtlAware: true),
          const SizedBox(height: Tk.s3),
          FlowField(label: t('paperLocation'), controller: location, rtlAware: true),
        ]),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t('cancel'))),
          FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(t('save'))),
        ],
      ),
    );
    if (ok != true) return;
    await cubit.savePaper(holder: holder.text, location: location.text);
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: 'Back', onPressed: () => Navigator.of(context).maybePop()),
        actions: [LangPill(label: t('language'), onPressed: context.read<LocaleCubit>().toggle)],
      ),
      body: BlocBuilder<DocumentCubit, ResourceState<DocumentDetail>>(
        builder: (context, state) {
          if (state is ResourceLoading<DocumentDetail>) {
            return ListView(padding: const EdgeInsets.all(Tk.s4), children: const [FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Skeleton(width: 160, height: 24), SizedBox(height: Tk.s3), Skeleton(), SizedBox(height: Tk.s2), Skeleton(width: 220)]))]);
          }
          if (state is ResourceFailed<DocumentDetail>) {
            final failure = state.failure;
            final forbidden = failure is RejectedFailure && failure.status == 403;
            return ListView(padding: const EdgeInsets.all(Tk.s4), children: [
              FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(t(failure.messageKey), style: flowText(Tk.tSm, color: Tk.muted)),
                // Emergency access: shown only with security.breakGlass; the reason is required and logged.
                if (forbidden && _cubit(context).capabilities['security.breakGlass'] == true) ...[
                  const SizedBox(height: Tk.s3),
                  ActionTile(icon: LucideIcons.triangleAlert, label: t('g.glassOpen'), danger: true, onTap: () => _breakGlass(context)),
                ],
              ])),
            ]);
          }
          final d = (state as ResourceLoaded<DocumentDetail>).data;
          final doc = d.doc;
          final where = doc['where'] as Map<String, dynamic>?;
          final actions = (doc['actions'] as Map<String, dynamic>?) ?? const {};
          final status = doc['status'] as String;
          final cards = <Widget>[
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Expanded(child: Text(doc['number'] as String, style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.15, letter: -0.48), textDirection: TextDirection.ltr, textAlign: t.isAr ? TextAlign.right : TextAlign.left)),
              FlowBadge(t(status), tone: statusTone(status)),
            ]),
            Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text('${doc['summary']}', style: flowText(Tk.tSm, color: Tk.muted, height: 1.5))),
            const SizedBox(height: Tk.s4),
            FlowCard(child: Column(children: [
              _Row(t('status'), t(status)),
              _Row(t('amount'), Strings.ltr('${doc['amount']} ${doc['currency']}')),
              _Row(t('creator'), Strings.iso('${doc['creatorName']}')),
              _Row(t('stage'), Strings.ltr('${doc['currentStep']} / ${(doc['workflowSteps'] as List?)?.length ?? ''}')),
            ])),
            if (where != null)
              _Section(t('whereNow'), LucideIcons.mapPin, [
                Text('${t('stageN')} ${where['step']}', style: flowText(Tk.tMd, w: FontWeight.w600)),
                const SizedBox(height: Tk.s1),
                Text((where['holders'] as List).isEmpty ? t('noHolder') : '${t('heldBy')} ${_holders(where['holders'] as List, t)}', style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
              ]),
            if (d.paper != null)
              _Section(t('paperTitle'), LucideIcons.fileText, [
                if (d.canPaper) Align(alignment: AlignmentDirectional.centerEnd, child: TextButton(onPressed: () => _editPaper(context, d.paper!), child: Text(d.paper!['holder'] == null && d.paper!['location'] == null ? t('paperRecord') : t('paperEdit')))),
                if (d.paper!['holder'] == null && d.paper!['location'] == null) Text(t('paperNone'), style: flowText(Tk.tSm, color: Tk.muted)),
                if (d.paper!['holder'] != null) Text('${t('paperHolder')}: ${Strings.iso(d.paper!['holder'] as String)}', style: flowText(Tk.tSm, height: 1.6)),
                if (d.paper!['location'] != null) Text('${t('paperLocation')}: ${Strings.iso(d.paper!['location'] as String)}', style: flowText(Tk.tSm, height: 1.6)),
              ]),
            if (d.trail != null)
              _Section(t('trail'), LucideIcons.history, [for (final e in d.trail!) Padding(padding: const EdgeInsets.only(bottom: Tk.s1), child: Text('${t('kind.${(e as Map<String, dynamic>)['kind']}')} · ${t('stageN')} ${e['step']}', style: flowText(Tk.tSm, height: 1.5)))]),
            if (d.eff['documents.forward'] == true || actions['forward'] == true || actions['reassign'] == true || actions['delete'] == true || (d.eff['files.downloadBulk'] == true && d.eff['files.download'] == true) || (d.paper != null && (d.eff['tracking.transfer'] == true || d.eff['tracking.reminders'] == true)))
              FlowCard(child: Column(children: [
                if (actions['forward'] == true) ActionTile(icon: LucideIcons.share2, label: t('g.forward'), onTap: () => _forward(context)),
                if (actions['reassign'] == true) ActionTile(icon: LucideIcons.arrowLeftRight, label: t('g.reassign'), onTap: () => _reassign(context, doc)),
                if (d.eff['files.downloadBulk'] == true && d.eff['files.download'] == true) ActionTile(icon: LucideIcons.download, label: t('g.downloadAll'), onTap: () => downloadZip(context, _cubit(context).id, '${doc['number']}')),
                if (d.paper != null && d.eff['tracking.transfer'] == true) ActionTile(icon: LucideIcons.handshake, label: t('g.transfer'), onTap: () => _transfer(context)),
                if (d.paper != null && d.eff['tracking.reminders'] == true) ActionTile(icon: LucideIcons.bell, label: t('g.remind'), onTap: _cubit(context).remind),
                if (actions['delete'] == true) ActionTile(icon: LucideIcons.trash2, label: t('g.deleteDraft'), danger: true, onTap: () => _deleteDraft(context, doc)),
              ])),
            if (actions['approve'] == true)
              Padding(
                padding: const EdgeInsets.only(top: Tk.s4),
                child: DecoratedBox(
                  decoration: BoxDecoration(borderRadius: BorderRadius.circular(Tk.rMd), boxShadow: Tk.shadowPill),
                  child: FilledButton.icon(onPressed: () => _approve(context, doc), icon: const Icon(LucideIcons.check, size: 16), label: Text(t('approve'))),
                ),
              ),
          ];
          return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [for (final c in cards) PageIn(child: c)]);
        },
      ),
    );
  }
}

class _Row extends StatelessWidget {
  const _Row(this.label, this.value);
  final String label;
  final String value;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: Tk.s1),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          SizedBox(width: 110, child: Text(label, style: flowText(Tk.tSm, color: Tk.muted))),
          Expanded(child: Text(value, style: flowText(Tk.tSm))),
        ]),
      );
}

class _Section extends StatelessWidget {
  const _Section(this.title, this.icon, this.children);
  final String title;
  final IconData icon;
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: Tk.s4),
        child: SizedBox(
          width: double.infinity,
          child: FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [CardTitle(title, icon: icon), ...children])),
        ),
      );
}
