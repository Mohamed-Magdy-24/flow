import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph.dart';
import 'package:flow_mobile/core/utils/signature_image.dart';
import 'package:flow_mobile/core/widgets/signature_pad.dart';
import 'package:file_picker/file_picker.dart' as fp;

/// One document: status, where it is now, custody (tracking accounts only) and the actions the server allows.
/// Where the paper is on its own cycle, drawn as the same strip the list cards carry.
class _HeaderStrip extends StatelessWidget {
  const _HeaderStrip({required this.step, required this.total});
  final int step;
  final int total;
  @override
  Widget build(BuildContext context) => Row(children: [
        for (var i = 1; i <= total; i++) ...[
          if (i > 1) const SizedBox(width: 3),
          Expanded(
            // The segment the paper stands on rises and fills; when it moves, the strip travels.
            child: AnimatedContainer(
              duration: Tk.dSlow,
              curve: Curves.easeOutBack,
              height: i == step ? 6 : 4,
              decoration: BoxDecoration(
                color: i == step ? Palette.accent : i < step ? Tk.tint(Palette.accent, 0.45) : Palette.surfaceMuted,
                borderRadius: BorderRadius.circular(Tk.rXs),
              ),
            ),
          ),
        ],
      ]);
}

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
  NoticeCubit _notice(BuildContext c) => c.read<NoticeCubit>();

  /// Approving: a stage that requires a signature will not accept one that was not drawn, so the
  /// pad comes up and the approve button stays disabled until something is on it. A signature drawn
  /// here is saved to the account first, like the web, and signs every approval after this one.
  Future<void> _approve(BuildContext context, Map<String, dynamic> doc) async {
    final t = _t(context);
    final cubit = _cubit(context);
    final onFile = doc['signatureOnFile'] == true;
    final required = doc['signatureRequired'] == true;
    String? drawn;
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => StatefulBuilder(
        builder: (c, setLocal) => AlertDialog(
          title: Text(t('actionsApproveTitle')),
          content: SingleChildScrollView(
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(required && !onFile ? t('actionsApproveNeedsSignature') : t('actionsApproveBody'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
              const SizedBox(height: Tk.s3),
              if (onFile)
                // The sentence names the person and their Flow ID, so it is filled from the account
                // rather than printed with its placeholders showing.
                FutureBuilder<JsonMap>(
                  future: context.read<ProfileRepository>().me(),
                  builder: (c, snap) {
                    final me = snap.data;
                    if (me == null) return const FlowLoading(size: 28);
                    final name = '${me['fullName'] ?? ''}';
                    final id = '${me['publicId'] ?? ''}';
                    return Text(
                      t('actionsSignatureOnFile').replaceAll('{name}', name).replaceAll('{id}', id),
                      style: flowText(Tk.tSm, height: 1.5),
                    );
                  },
                )
              else ...[
                SignaturePad(t: t, onChanged: (v) => setLocal(() => drawn = v)),
                Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: TextButton.icon(
                    onPressed: () async {
                      final bytes = await _pickSignaturePicture(c);
                      if (bytes != null) setLocal(() => drawn = bytes);
                    },
                    icon: const Icon(LucideIcons.upload, size: 16),
                    label: Text(t('actionsSignatureUpload')),
                  ),
                ),
              ],
            ]),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t('cancel'))),
            FilledButton(
              onPressed: required && !onFile && drawn == null ? null : () => Navigator.pop(c, true),
              child: Text(t('actionsApprove')),
            ),
          ],
        ),
      ),
    );
    if (ok != true) return;
    await cubit.approve(doc['version'], signature: onFile ? null : drawn);
  }

  /// Sending it back with a reason: to the writer, or to the accounts admin. The reason is required
  /// and the same length rule as the web applies, so a paper never comes back with nothing on it.
  Future<void> _return(BuildContext context, Map<String, dynamic> doc) async {
    final t = _t(context);
    final cubit = _cubit(context);
    final comment = TextEditingController();
    final to = await showDialog<String>(
      context: context,
      builder: (c) => StatefulBuilder(
        builder: (c, setLocal) => AlertDialog(
          title: Text(t('actionsReturnTitle')),
          content: SingleChildScrollView(
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(t('actionsReturnBody'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
              const SizedBox(height: Tk.s3),
              FlowField(label: t('actionsReturnComment'), hint: t('actionsReturnHint'), controller: comment, maxLines: 4, rtlAware: true, onChanged: (_) => setLocal(() {})),
            ]),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(c), child: Text(t('cancel'))),
            TextButton(
              onPressed: _commentOk(comment.text) ? () => Navigator.pop(c, 'creator') : null,
              child: Text(t('actionsReturnToWriter')),
            ),
            FilledButton(
              onPressed: _commentOk(comment.text) ? () => Navigator.pop(c, 'accounts_admin') : null,
              child: Text(t('actionsSendToAdmin')),
            ),
          ],
        ),
      ),
    );
    if (to == null) return;
    await cubit.returnDocument(doc['version'], comment.text.trim(), to);
  }

  /// A picture of a signature instead of drawing one. The signature is
  /// extracted from the photo on the device — paper removed, ink cropped —
  /// and only that transparent PNG is sent; the photo itself never is, and
  /// a picture with no readable ink is refused rather than sent raw (the
  /// server stores PNG only).
  Future<String?> _pickSignaturePicture(BuildContext context) async {
    final notice = _notice(context);
    fp.PlatformFile? f;
    try {
      f = await fp.FilePicker.pickFile(type: fp.FileType.image);
    } catch (_) {
      notice.show('attachments.pickerUnavailable');
      return null;
    }
    if (f == null) return null;
    final bytes = await f.readAsBytes();
    if (bytes.length > 20 * 1024 * 1024) {
      notice.show('actionsSignatureTooLarge');
      return null;
    }
    final extracted = await extractSignaturePng(bytes);
    if (extracted != null) return base64Encode(extracted);
    notice.show(signatureMimeOf(bytes) == null ? 'actionsSignatureType' : 'actionsSignatureTooLarge');
    return null;
  }

  /// The web's rule for a return or a cancel reason: at least 10 characters, at most 2000.
  static bool _commentOk(String text) {
    final trimmed = text.trim();
    return trimmed.length >= 10 && trimmed.length <= 2000;
  }

  Future<void> _uploadAttachment(BuildContext context, {String? slotKey}) async {
    final cubit = _cubit(context);
    final notice = _notice(context);
    fp.PlatformFile? f;
    try {
      f = await fp.FilePicker.pickFile();
    } catch (_) {
      notice.show('attachments.pickerUnavailable');
      return;
    }
    if (f == null) return; // Nothing chosen: that is a cancel, not a failure.
    await cubit.uploadAttachment(f.name, await f.readAsBytes(), slotKey: slotKey);
  }

  Future<void> _downloadAttachment(BuildContext context, Map<String, dynamic> a) async {
    final cubit = _cubit(context);
    final bytes = await cubit.attachmentBytes('${a['id']}');
    if (bytes == null) return;
    try {
      await fp.FilePicker.saveFile(fileName: '${a['fileName']}', bytes: Uint8List.fromList(bytes));
    } catch (_) {
      // No save dialog on this platform; the bytes were still fetched.
    }
  }

  Future<void> _downloadPdfForm(BuildContext context, String mode, String number) async {
    final bytes = await _cubit(context).pdfFormBytes(mode);
    if (bytes == null) return;
    try {
      await fp.FilePicker.saveFile(fileName: '$number-$mode.pdf', bytes: Uint8List.fromList(bytes));
    } catch (_) {
      // No save dialog on this platform; the bytes were still fetched.
    }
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

  /// One custody-trail line: the kind in words, its stage when it has one (a hand-over has
  /// none), and who it names. A kind the catalogue does not know reads as its code, never as
  /// the lookup key.
  String _trailLine(Strings t, Map<String, dynamic> e) {
    final kind = '${e['kind']}';
    final label = t('kind.$kind');
    return [
      label == 'kind.$kind' ? kind : label,
      if (e['step'] != null) '${t('stageN')} ${e['step']}',
      if (e['actor'] != null) Strings.iso('${e['actor']}'),
    ].join(' · ');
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
        title: Text(t('trackingPaperTitle')),
        content: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, children: [
          FlowField(label: t('paperHolder'), controller: holder, rtlAware: true),
          const SizedBox(height: Tk.s3),
          FlowField(label: t('paperLocation'), controller: location, rtlAware: true),
        ])),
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
            return ListView(padding: const EdgeInsets.all(Tk.s4), children: const [FlowCard(child: Center(child: FlowLoading(size: 64)))]);
          }
          if (state is ResourceFailed<DocumentDetail>) {
            final failure = state.failure;
            final forbidden = failure is RejectedFailure && failure.status == 403;
            return ListView(padding: const EdgeInsets.all(Tk.s4), children: [
              FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(Failure.from(failure).sentence(t), style: flowText(Tk.tSm, color: Palette.muted)),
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
            // The number is the paper's identity, not its title: small, mono, accent. The summary is
            // what a person reads, so it carries the size.
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Expanded(
                child: Text(
                  doc['number'] as String,
                  style: flowText(Tk.t2xs, w: FontWeight.w700, color: Palette.accent, letter: -0.01),
                  textDirection: TextDirection.ltr,
                  textAlign: t.isAr ? TextAlign.right : TextAlign.left,
                ),
              ),
              FlowBadge(t(status), tone: statusTone(status)),
            ]),
            Padding(padding: const EdgeInsets.only(top: Tk.s1), child: Text('${doc['summary']}', style: flowText(Tk.tLg, w: FontWeight.w600, height: 1.3, letter: -0.02))),
            if (doc['currentStep'] != null && (doc['workflowSteps'] as List?)?.length != null) ...[
              const SizedBox(height: Tk.s3),
              _HeaderStrip(step: (doc['currentStep'] as num).toInt(), total: (doc['workflowSteps'] as List).length),
            ],
            const SizedBox(height: Tk.s4),
            FlowCard(child: Column(children: [
              _Row(t('status'), t(status)),
              // Grouped the same way the budget screen groups it: one paper must not read as two numbers.
              _Row(t('amount'), Strings.ltr(formatMoney(doc['amount'], '${doc['currency'] ?? ''}'))),
              _Row(t('creator'), Strings.iso('${doc['creatorName']}')),
              if (doc['currentStep'] != null) _Row(t('stage'), Strings.ltr('${doc['currentStep']} / ${(doc['workflowSteps'] as List?)?.length ?? ''}')),
            ])),
            CycleGraphSection(doc: doc, t: t),
            if (where != null)
              _Section(t('whereNow'), LucideIcons.mapPin, [
                Text('${t('stageN')} ${where['step']}', style: flowText(Tk.tMd, w: FontWeight.w600)),
                const SizedBox(height: Tk.s1),
                Text((where['holders'] as List).isEmpty ? t('noHolder') : '${t('heldBy')} ${_holders(where['holders'] as List, t)}', style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
              ]),
            if (d.paper != null)
              _Section(t('trackingPaperTitle'), LucideIcons.fileText, [
                if (d.canPaper) Align(alignment: AlignmentDirectional.centerEnd, child: TextButton(onPressed: () => _editPaper(context, d.paper!), child: Text(d.paper!['holder'] == null && d.paper!['location'] == null ? t('paperRecord') : t('trackingPaperEdit')))),
                if (d.paper!['holder'] == null && d.paper!['location'] == null) Text(t('trackingPaperNone'), style: flowText(Tk.tSm, color: Palette.muted)),
                if (d.paper!['holder'] != null) Text('${t('paperHolder')}: ${Strings.iso(d.paper!['holder'] as String)}', style: flowText(Tk.tSm, height: 1.6)),
                if (d.paper!['location'] != null) Text('${t('paperLocation')}: ${Strings.iso(d.paper!['location'] as String)}', style: flowText(Tk.tSm, height: 1.6)),
              ]),
            if (d.eff['documents.forward'] == true || actions['forward'] == true || actions['reassign'] == true || actions['delete'] == true || (d.eff['files.downloadBulk'] == true && d.eff['files.download'] == true) || (d.eff['tracking.transfer'] == true || (d.paper != null && d.eff['tracking.reminders'] == true)))
              FlowCard(child: Column(children: [
                if (actions['forward'] == true) ActionTile(icon: LucideIcons.share2, label: t('g.forward'), onTap: () => _forward(context)),
                if (actions['reassign'] == true) ActionTile(icon: LucideIcons.arrowLeftRight, label: t('g.reassign'), onTap: () => _reassign(context, doc)),
                if (d.eff['files.downloadBulk'] == true && d.eff['files.download'] == true) ActionTile(icon: LucideIcons.download, label: t('g.downloadAll'), onTap: () => downloadZip(context, _cubit(context).id, '${doc['number']}')),
                if (d.eff['tracking.transfer'] == true) ActionTile(icon: LucideIcons.handshake, label: t('g.transfer'), onTap: () => _transfer(context)),
                if (d.paper != null && d.eff['tracking.reminders'] == true) ActionTile(icon: LucideIcons.bell, label: t('g.remind'), onTap: _cubit(context).remind),
                ActionTile(icon: LucideIcons.printer, label: t('pdfFormPrintFull'), onTap: () => _downloadPdfForm(context, 'full', '${doc['number'] ?? doc['id']}')),
                ActionTile(icon: LucideIcons.printer, label: t('pdfFormPrintInputs'), onTap: () => _downloadPdfForm(context, 'inputs', '${doc['number'] ?? doc['id']}')),
                if (actions['delete'] == true) ActionTile(icon: LucideIcons.trash2, label: t('g.deleteDraft'), danger: true, onTap: () => _deleteDraft(context, doc)),
              ])),
            LinksSection(links: d.links ?? const <String, dynamic>{}, t: t, onOpen: (id) => Navigator.of(context).push(flowRoute((_) => DocumentScreen(id: id)))),
            FieldsSection(doc: doc, t: t),
            StatusListSection(doc: doc, t: t),
            AttachmentsSection(
              items: d.attachments,
              slots: (doc['attachmentSlots'] as List?) ?? const [],
              t: t,
              canUpload: d.eff['files.upload'] == true,
              onDownload: (a) => _downloadAttachment(context, a),
              onUpload: (slotKey) => _uploadAttachment(context, slotKey: slotKey),
            ),
            TimelineSection(doc: doc, t: t, signature: (stepNo, revision) => _cubit(context).signatureBytes(stepNo, revision)),
            if (d.trail != null)
              _Section(t('trail'), LucideIcons.history, [for (final e in d.trail!) Padding(padding: const EdgeInsets.only(bottom: Tk.s1), child: Text(_trailLine(t, e as Map<String, dynamic>), style: flowText(Tk.tSm, height: 1.5)))]),
            if (actions['return'] == true)
              FlowCard(child: Column(children: [
                ActionTile(icon: LucideIcons.undo2, label: t('actionsReturn'), onTap: () => _return(context, doc)),
              ])),
            if (actions['approve'] == true)
              Padding(
                padding: const EdgeInsets.only(top: Tk.s4),
                child: DecoratedBox(
                  decoration: BoxDecoration(borderRadius: BorderRadius.circular(Tk.rMd), boxShadow: Palette.shadowPill),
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
        child: LayoutBuilder(builder: (context, box) => Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              SizedBox(width: (box.maxWidth * 0.38).clamp(72.0, 150.0), child: Text(label, style: flowText(Tk.tSm, color: Palette.muted))),
              const SizedBox(width: Tk.s2),
              Expanded(child: Text(value, style: flowText(Tk.tSm))),
            ])),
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
