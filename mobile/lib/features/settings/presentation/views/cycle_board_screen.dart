import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';

/// The type's cycle, read on a phone.
///
/// The web draws it as a board that is dragged and wired with a mouse; a thumb cannot honestly do
/// that, so the phone reads the same board instead: every stage in order, what it decides, whether
/// it needs a signature, where a return goes, and - the part a person actually asks about - each
/// branch with its condition and the stage each side leads to. Editing stays on the web and the
/// screen says so rather than offering a broken editor.
class CycleBoardScreen extends StatefulWidget {
  const CycleBoardScreen({super.key, required this.typeCode, required this.title});
  final String typeCode;
  final String title;

  @override
  State<CycleBoardScreen> createState() => _CycleBoardScreenState();
}

class _CycleBoardScreenState extends State<CycleBoardScreen> {
  JsonMap? _canvas;
  Object? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final cycles = await context.read<AdminRepository>().cycles();
      // The cycle that runs this type: the one the type points at, or the one built on its code.
      final mine = cycles.where((c) {
        final code = '${c['docTypeCode'] ?? ''}';
        final cycleCode = '${c['code'] ?? ''}';
        return code == widget.typeCode || cycleCode == widget.typeCode || cycleCode.startsWith('${widget.typeCode}_');
      }).toList();
      if (mounted) setState(() => _canvas = mine.isEmpty ? null : mine.first);
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  List<JsonMap> _list(Object? raw) => (raw as List<dynamic>? ?? const [])
      .whereType<Map>()
      .map((e) => Map<String, dynamic>.from(e))
      .toList();

  String _text(Object? value) => value == null ? '' : '$value';

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final nodes = _list(_canvas?['nodes']).where((n) => _text(n['kind']) == 'approval' || _text(n['kind']) == 'subflow').toList()
      ..sort((a, b) => ((a['stepNo'] as num?)?.toInt() ?? 0).compareTo((b['stepNo'] as num?)?.toInt() ?? 0));
    final edges = _list(_canvas?['edges']);
    final byId = {for (final n in _list(_canvas?['nodes'])) _text(n['id']): n};

    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).maybePop()),
        actions: [LangPill(label: t('language'), onPressed: context.read<LocaleCubit>().toggle)],
      ),
      body: _error != null
          ? ListView(padding: const EdgeInsets.all(Tk.s4), children: [FlowCard(child: Text(t('common.error'), style: flowText(Tk.tSm, color: Palette.muted)))])
          : _canvas == null
              ? ListView(padding: const EdgeInsets.all(Tk.s4), children: const [FlowCard(child: Center(child: FlowLoading(size: 64)))])
              : ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
                  PageIn(child: Text(widget.title, style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68))),
                  const SizedBox(height: Tk.s2),
                  PageIn(child: Text(t('cycleBoardNote'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5))),
                  const SizedBox(height: Tk.s4),
                  if (nodes.isEmpty) PageIn(child: FlowCard(child: Text(t('detail.timelineEmpty'), style: flowText(Tk.tSm, color: Palette.muted)))),
                  for (final node in nodes) _stage(t, node, edges, byId),
                ]),
    );
  }

  /// The field and the operator a condition names are keys, not words: `amount` and `gt`, and the
  /// demo data still carries the older `>` spelling. Both go through the catalogue, the same way a
  /// form's field labels do, and a key the catalogue has never heard of shows nothing rather than
  /// printing itself on the screen.
  String _conditionField(Strings t, String field) {
    if (field.isEmpty) return '';
    final direct = t('canvas.field.$field');
    if (direct != 'canvas.field.$field') return direct;
    final plain = t(field);
    if (plain != field) return plain;
    debugPrint('MISSING CONDITION FIELD LABEL: field=$field - the catalogue has no entry for it');
    return '';
  }

  String _conditionOp(Strings t, String op) {
    const legacy = {">": "gt", ">=": "gte", "<": "lt", "<=": "lte", "=": "eq", "!=": "neq"};
    final key = legacy[op] ?? op;
    if (key.isEmpty) return '';
    final word = t('canvas.op.$key');
    if (word != 'canvas.op.$key') return word;
    debugPrint('MISSING CONDITION OPERATOR LABEL: op=$op - the catalogue has no entry for it');
    return '';
  }

  Widget _stage(Strings t, JsonMap node, List<JsonMap> edges, Map<String, JsonMap> byId) {
    final id = _text(node['id']);
    final config = (node['config'] as Map?) ?? const {};
    final condition = (node['condition'] as Map?);
    final stepNo = (node['stepNo'] as num?)?.toInt();
    final isSubflow = _text(node['kind']) == 'subflow';
    final subflowType = _text(config['subflowTypeCode']);
    final holder = isSubflow
        ? '${t('canvas.kind.subflow')}${subflowType.isEmpty ? '' : ' · @${Strings.ltr(subflowType)}'}'
        : _text(node['ownerName']).isNotEmpty
            ? Strings.iso(_text(node['ownerName']))
            : t('roles.${_text(node['ownerRole'])}');
    String targetOf(String branch) {
      final edge = edges.where((e) => _text(e['from']) == id && _text(e['branch']) == branch).firstOrNull;
      if (edge == null) return '';
      final to = byId[_text(edge['to'])];
      final n = (to?['stepNo'] as num?)?.toInt();
      if (n != null) return t('common.step').replaceAll('{step}', '$n');
      final label = _text(to?['label']);
      return label.isEmpty ? '' : t(label);
    }

    return PageIn(
      child: Padding(
        padding: const EdgeInsets.only(bottom: Tk.s3),
        child: FlowCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Expanded(child: Text('${stepNo ?? '-'} · $holder', style: flowText(Tk.tMd, w: FontWeight.w600))),
              if (config['requiresSignature'] == true) FlowBadge(t('cycleNeedsSignature'), tone: Tone.warning),
            ]),
            const SizedBox(height: Tk.s1),
            Text(
              isSubflow
                  ? t('canvas.subflowHint')
                  : '${t('docadmin.action')}: ${t('docadmin.${_text(config['actionKind']) == 'receive_and_approve' ? 'receiveApprove' : 'approve'}')}'
                      ' · ${t('docadmin.returnTo')}: ${_text(config['returnTo']) == 'accounts_admin' ? t('actions.sendToAdmin') : t('actions.returnToWriter')}',
              style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
            ),
            if ((condition != null && condition.isNotEmpty) || isSubflow) ...[
              const SizedBox(height: Tk.s3),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(Tk.s3),
                decoration: BoxDecoration(color: Palette.surfaceHover, borderRadius: BorderRadius.circular(Tk.rMd)),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(isSubflow ? t('canvas.subflowType') : t('canvas.condition'), style: flowText(Tk.tXs, w: FontWeight.w600, color: Palette.muted)),
                  const SizedBox(height: Tk.s1),
                  if (!isSubflow)
                    Text(
                      '${_conditionField(t, _text(condition?['field']))} ${_conditionOp(t, _text(condition?['op']))} ${_text(condition?['value'])}',
                      style: flowText(Tk.tSm, height: 1.5),
                    ),
                  const SizedBox(height: Tk.s2),
                  for (final side in const ['true', 'false'])
                    Padding(
                      padding: const EdgeInsets.only(top: 2),
                      child: Text(
                        // A directional glyph points the way the reader travels, so it mirrors in Arabic.
                        '${isSubflow ? t('canvas.subflowBranch.$side') : t('canvas.branch.$side')} ${t.isAr ? '←' : '→'} ${targetOf(side).isEmpty ? t('canvasBranchNone') : targetOf(side)}',
                        style: flowText(Tk.tXs, height: 1.4),
                      ),
                    ),
                ]),
              ),
            ],
          ]),
        ),
      ),
    );
  }
}
