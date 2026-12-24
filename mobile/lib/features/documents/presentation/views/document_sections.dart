import 'dart:typed_data';

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/utils/json.dart';

/// The server's lists are read defensively: a field the page does not expect is skipped, never a crash.
List<JsonMap> _maps(Object? value) => (value as List<dynamic>? ?? const [])
    .whereType<Map>()
    .map((e) => Map<String, dynamic>.from(e))
    .toList();

/// The paper's own fields, labelled with the names its document type gives them. The labels travel
/// with the paper, so the phone never guesses a translation key the way a second catalogue would.
class FieldsSection extends StatelessWidget {
  const FieldsSection({super.key, required this.doc, required this.t});
  final JsonMap doc;
  final Strings t;

  String _label(String key) {
    final fields = _maps(doc['fields']);
    for (final f in fields) {
      if ('${f['key']}' != key) continue;
      final own = t.isAr ? f['labelAr'] ?? f['labelEn'] : f['labelEn'] ?? f['labelAr'];
      if (own != null && '$own'.isNotEmpty) return '$own';
      final labelKey = f['labelKey'];
      if (labelKey != null) return t('$labelKey');
    }
    return key;
  }

  /// The web's rule: an option is shown by its translated name, and a value nobody named is shown
  /// as it was stored rather than as a made-up word.
  String _value(Object? raw) {
    final text = '$raw';
    if (raw is! String || text.isEmpty) return text;
    final key = 'forms.options.$text';
    final named = t(key);
    return named == key ? text : named;
  }

  @override
  Widget build(BuildContext context) {
    final payload = (doc['payload'] as Map<String, dynamic>?) ?? const <String, dynamic>{};
    final rows = <Widget>[
      _DetailRow(t('commonFactory'), Strings.ltr('${doc['siteCode'] ?? ''}')),
      _DetailRow(t('commonType'), Strings.ltr('${doc['typeCode'] ?? ''}')),
      _DetailRow(t('detailCreatedAt'), doc['createdAt'] == null ? '' : formatTimestamp('${doc['createdAt']}', isAr: t.isAr)),
      for (final entry in payload.entries) _DetailRow(_label(entry.key), _value(entry.value)),
    ];
    return _Section(t('detailTabsDetails'), LucideIcons.list, rows);
  }
}

/// Every status the type can reach, with the one the paper is standing on marked, like the web's
/// status list. The words come from the type's own list, not from a fixed set in the app.
class StatusListSection extends StatelessWidget {
  const StatusListSection({super.key, required this.doc, required this.t});
  final JsonMap doc;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final statuses = _maps(doc['statuses']);
    final current = doc['currentStatus'] as JsonMap?;
    if (statuses.isEmpty) return const SizedBox.shrink();
    String label(JsonMap e) {
      final own = t.isAr ? e['nameAr'] ?? e['nameEn'] : e['nameEn'] ?? e['nameAr'];
      if (own != null && '$own'.isNotEmpty) return '$own';
      // A stage has no name of its own: it is "Stage 3", the words the web uses for it, never a code.
      if (e['kind'] == 'stage' && e['stepNo'] != null) return t('docadmin.stage').replaceAll('{n}', '${e['stepNo']}');
      return t('${e['code']}');
    }

    return _Section(t('detailStatusList'), LucideIcons.workflow, [
      for (final e in statuses)
        Padding(
          padding: const EdgeInsets.only(bottom: Tk.s1),
          child: Row(children: [
            Icon('${e['code']}' == '${current?['code']}' ? LucideIcons.circleDot : LucideIcons.circle, size: 14, color: '${e['code']}' == '${current?['code']}' ? Palette.accent : Palette.subtle),
            const SizedBox(width: Tk.s2),
            Expanded(child: Text(label(e), style: flowText(Tk.tSm, w: '${e['code']}' == '${current?['code']}' ? FontWeight.w600 : FontWeight.w400))),
          ]),
        ),
    ]);
  }
}

/// The papers this one came from and the papers it produced, each with its own state.
class LinksSection extends StatelessWidget {
  const LinksSection({super.key, required this.links, required this.t, required this.onOpen});
  final JsonMap links;
  final Strings t;
  final ValueChanged<String> onOpen;

  Widget _group(String heading, List<JsonMap> rows, String idKey, String numberKey, String navCodeKey, String summaryKey, String statusKey) {
    if (rows.isEmpty) return const SizedBox.shrink();
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(heading, style: flowText(Tk.tSm, w: FontWeight.w600)),
      const SizedBox(height: Tk.s2),
      for (final r in rows)
        InkWell(
          onTap: () => onOpen('${r[idKey]}'),
          child: Padding(
            padding: const EdgeInsets.only(bottom: Tk.s2),
            child: Row(children: [
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(Strings.ltr('${r[numberKey] ?? t('linksNoNumber')}'), style: flowText(Tk.tSm, w: FontWeight.w600)),
                if (r[navCodeKey] != null)
                  Text(Strings.ltr('Navision ${r[navCodeKey]}'), style: flowText(Tk.tSm, color: Palette.muted)),
                Text('${r[summaryKey]}', style: flowText(Tk.tSm, color: Palette.muted), maxLines: 2, overflow: TextOverflow.ellipsis),
              ])),
              const SizedBox(width: Tk.s2),
              FlowBadge(t('${r[statusKey]}'), tone: Tone.neutral),
              const SizedBox(width: Tk.s1),
              FlowBadge(r['required'] == true ? t('linksRequired') : t('linksInformational'), tone: r['required'] == true ? Tone.warning : Tone.success),
            ]),
          ),
        ),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final parents = _maps(links['parents']);
    final children = _maps(links['children']);
    if (parents.isEmpty && children.isEmpty) return const SizedBox.shrink();
    return _Section(t('linksTitle'), LucideIcons.link, [
      _group(t('linksFrom'), parents, 'parentId', 'parentNumber', 'parentNavCode', 'parentSummary', 'parentStatus'),
      if (parents.isNotEmpty && children.isNotEmpty) const SizedBox(height: Tk.s3),
      _group(t('linksProduced'), children, 'childId', 'childNumber', 'childNavCode', 'childSummary', 'childStatus'),
    ]);
  }
}

/// The stages the paper has been through and the one it waits on, with the decision, who took it,
/// when, their comment and their signature. Pending rows say who it is waiting for.
class TimelineSection extends StatelessWidget {
  const TimelineSection({super.key, required this.doc, required this.t, required this.signature});
  final JsonMap doc;
  final Strings t;

  /// Loads the picture one stage's approver gave, or null when there is none to show.
  final Future<List<int>?> Function(int stepNo, int revision) signature;

  String _role(int stepNo) {
    final steps = _maps(doc['workflowSteps']);
    for (final s in steps) {
      if ((s['stepNo'] as num?)?.toInt() != stepNo) continue;
      // A subflow stage is held by nobody: it waits on a linked paper of the invoked type.
      if (s['actionKind'] == 'subflow') {
        final type = s['subflowTypeCode'];
        return type == null || '$type'.isEmpty
            ? t('canvas.kind.subflow')
            : t('canvas.subflowWaiting').replaceAll('{type}', Strings.ltr('$type'));
      }
      return s['assigneeName'] != null ? Strings.iso('${s['assigneeName']}') : t('roles.${s['roleCode']}');
    }
    return t('roles.standard_user');
  }

  @override
  Widget build(BuildContext context) {
    final decided = _maps(doc['steps']).where((s) => s['decision'] != null).toList();
    final pending = doc['status'] == 'IN_REVIEW' && doc['currentStep'] != null
        ? [
            <String, dynamic>{
              'step_no': doc['currentStep'],
              'revision': doc['revision'],
              'decision': null,
              'comment': null,
              'decided_at': null,
              'assignee_name': _maps(doc['pendingHolders']).map((h) => Strings.iso('${h['name']}')).join(t('detailNameSep')),
              'signed': false,
            }
          ]
        : <JsonMap>[];
    final rows = [...decided, ...pending];
    if (rows.isEmpty) {
      return _Section(t('detailTabsTimeline'), LucideIcons.history, [Text(t('detailTimelineEmpty'), style: flowText(Tk.tSm, color: Palette.muted))]);
    }
    return _Section(t('detailTabsTimeline'), LucideIcons.history, [
      for (final r in rows)
        Padding(
          padding: const EdgeInsets.only(bottom: Tk.s3),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Text(Strings.ltr('${r['step_no']} · '), style: flowText(Tk.tSm, w: FontWeight.w600)),
              Expanded(child: Text(_role((r['step_no'] as num).toInt()), style: flowText(Tk.tSm, w: FontWeight.w600))),
              FlowBadge(r['decision'] == null ? t('detailPendingDecision') : t('detailDecision.${r['decision']}'), tone: r['decision'] == null ? Tone.neutral : Tone.success),
            ]),
            const SizedBox(height: Tk.s1),
            Text(
              r['decision'] == null
                  ? (r['assignee_name'] == null || '${r['assignee_name']}'.isEmpty ? t('detailNoHolder') : t('detailWaitingFor').replaceAll('{names}', '${r['assignee_name']}'))
                  : '${r['assignee_name'] ?? ''}',
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
            if (r['decided_at'] != null) Text(formatTimestamp('${r['decided_at']}', isAr: t.isAr), textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Palette.subtle)),
            if (r['comment'] != null && '${r['comment']}'.isNotEmpty) Padding(padding: const EdgeInsets.only(top: Tk.s1), child: Text('${r['comment']}', style: flowText(Tk.tSm, height: 1.5))),
            if (r['signed'] == true)
              Padding(
                padding: const EdgeInsets.only(top: Tk.s2),
                child: FutureBuilder<List<int>?>(
                  future: signature((r['step_no'] as num).toInt(), (r['revision'] as num?)?.toInt() ?? 1),
                  builder: (context, snap) {
                    final bytes = snap.data;
                    if (bytes == null || bytes.isEmpty) return const SizedBox.shrink();
                    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      ConstrainedBox(constraints: const BoxConstraints(maxHeight: 64), child: Image.memory(Uint8List.fromList(bytes), fit: BoxFit.contain)),
                      Text('${r['signer_name'] ?? r['assignee_name'] ?? ''}', style: flowText(Tk.tXs, color: Palette.muted)),
                    ]);
                  },
                ),
              ),
          ]),
        ),
    ]);
  }
}

/// The paper's files: what is attached, who added it and when, a download for each, and an upload
/// when the account may add one. The same panel and the same refusals as the web.
class AttachmentsSection extends StatelessWidget {
  const AttachmentsSection({super.key, required this.items, this.slots = const [], required this.t, required this.onDownload, required this.onUpload, required this.canUpload});
  final List<dynamic> items;
  final List<dynamic> slots;
  final Strings t;
  final void Function(Map<String, dynamic> attachment) onDownload;
  final void Function(String? slotKey) onUpload;
  final bool canUpload;

  static String size(int bytes) {
    if (bytes < 1024) return '$bytes B';
    if (bytes < 1024 * 1024) return '${(bytes / 1024).toStringAsFixed(1)} KB';
    return '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';
  }

  @override
  Widget build(BuildContext context) => _Section(t('detailTabsAttachments'), LucideIcons.paperclip, [
        for (final rawSlot in slots)
          if (rawSlot is Map)
            Builder(builder: (context) {
              final slot = Map<String, dynamic>.from(rawSlot);
              final filled = items.any((a) => a is Map && a['slotKey'] == slot['key']);
              return Padding(
                padding: const EdgeInsets.only(bottom: Tk.s2),
                child: Row(children: [
                  const Icon(LucideIcons.paperclip, size: 15),
                  const SizedBox(width: Tk.s2),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text('${t.isAr ? slot['nameAr'] : slot['nameEn']}', style: flowText(Tk.tSm, w: FontWeight.w500)),
                      Text('${slot['required'] == true ? t('attachments.slotRequired') : t('attachments.slotOptional')} · ${filled ? t('attachments.slotFilled') : t('attachments.slotMissing')}', style: flowText(Tk.tXs, color: Palette.muted)),
                    ]),
                  ),
                  if (canUpload) TextButton(onPressed: () => onUpload('${slot['key']}'), child: Text(t('attachments.uploadToSlot'))),
                ]),
              );
            }),
        if (items.isEmpty) Text(t('attachmentsEmpty'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
        for (final raw in items)
          Builder(builder: (context) {
            if (raw is! Map) return const SizedBox.shrink();
            final a = Map<String, dynamic>.from(raw);
            return Padding(
              padding: const EdgeInsets.only(bottom: Tk.s2),
              child: Row(children: [
                const Icon(LucideIcons.paperclip, size: 15),
                const SizedBox(width: Tk.s2),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('${a['fileName']}', style: flowText(Tk.tSm, w: FontWeight.w500), maxLines: 2, overflow: TextOverflow.ellipsis),
                    Text([if (a['byteSize'] case final num bytes) size(bytes.toInt()), if (a['uploadedByName'] case final String name) Strings.iso(name)].join(' · '), style: flowText(Tk.tXs, color: Palette.muted)),
                  ]),
                ),
                IconButton(tooltip: t('attachmentsDownload'), icon: const Icon(LucideIcons.download, size: 16), onPressed: () => onDownload(a)),
              ]),
            );
          }),
        if (canUpload) Align(alignment: AlignmentDirectional.centerStart, child: TextButton.icon(onPressed: () => onUpload(null), icon: const Icon(LucideIcons.upload, size: 16), label: Text(t('attachmentsUpload')))),
      ]);
}

class _DetailRow extends StatelessWidget {
  const _DetailRow(this.label, this.value);
  final String label;
  final String value;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: Tk.s1),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          SizedBox(width: 120, child: Text(label, style: flowText(Tk.tSm, color: Palette.muted))),
          Expanded(child: Text(value, style: flowText(Tk.tSm, height: 1.5))),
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
