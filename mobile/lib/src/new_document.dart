import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../core/failure.dart';
import '../presentation/common/dialogs.dart';
import 'screens.dart';
import 'strings.dart';
import 'theme.dart';

/// New document form. The types, factories and fields all come from the server, so the same permissions and factory rules apply as on the web.
class NewDocumentScreen extends StatefulWidget {
  const NewDocumentScreen({super.key, required this.session, required this.types, required this.sites, this.canOnBehalf = false});
  final bool canOnBehalf;
  final Session session;
  final List<Map<String, dynamic>> types;
  final List<Map<String, dynamic>> sites;
  @override
  State<NewDocumentScreen> createState() => _NewDocumentScreenState();
}

class _NewDocumentScreenState extends State<NewDocumentScreen> {
  Map<String, dynamic>? _type;
  String? _siteId;
  String? _onBehalfId;
  final _summary = TextEditingController();
  final _amount = TextEditingController();
  final _currency = TextEditingController(text: 'EGP');
  final _values = <String, TextEditingController>{};
  bool _busy = false;
  String? _error;

  Strings get t => widget.session.strings;

  @override
  void initState() {
    super.initState();
    _siteId = widget.sites.isEmpty ? null : (widget.sites.firstWhere((s) => s['isDefault'] == true, orElse: () => widget.sites.first)['id'] as String);
    if (widget.types.length == 1) _type = widget.types.first;
  }

  List<Map<String, dynamic>> get _fields => ((_type?['formSchema'] as Map<String, dynamic>?)?['fields'] as List<dynamic>? ?? const []).cast<Map<String, dynamic>>();

  String _fieldLabel(Map<String, dynamic> f) => '${(t.isAr ? f['labelAr'] : f['labelEn']) ?? f['labelKey']}';
  String _typeName(Map<String, dynamic> x) => '${t.isAr ? x['nameAr'] : x['nameEn']}';

  Future<void> _save(bool submit) async {
    final type = _type;
    if (type == null || _siteId == null || _busy) return;
    final payload = <String, dynamic>{};
    for (final f in _fields) {
      final raw = (_values[f['key']]?.text ?? '').trim();
      if (raw.isEmpty) continue;
      payload['${f['key']}'] = f['type'] == 'number' ? num.tryParse(raw) ?? raw : raw;
    }
    final amount = _amount.text.trim();
    setState(() { _busy = true; _error = null; });
    String? id;
    try {
      final created = await widget.session.api.postMap('/documents', {
        'typeCode': type['code'], 'siteId': _siteId, if (_onBehalfId != null) 'onBehalfOfId': _onBehalfId, 'summary': _summary.text.trim(),
        'amount': amount.isEmpty ? null : amount, 'currency': amount.isEmpty ? null : _currency.text.trim().toUpperCase(), 'payload': payload,
      });
      id = created['id'] as String;
      if (submit) await widget.session.api.post('/documents/$id/submit', {'version': created['version']});
      if (mounted) Navigator.of(context).pop(id);
    } catch (e) {
      if (id != null && mounted) {
        // The draft exists; open it so nothing is created twice.
        final needs = (type['minAttachments'] as num?)?.toInt() ?? 0;
        if (needs > 0) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(t('needsAttach').replaceAll('{count}', '$needs'))));
        Navigator.of(context).pop(id);
        return;
      }
      if (mounted) setState(() => _error = e is ApiException && e.status == 422 ? t('fieldsRequired') : failureText(t, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Widget _dropdown<T>({required String label, required T? value, required List<DropdownMenuItem<T>> items, required ValueChanged<T?> onChanged}) =>
      Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(label, style: flowText(Tk.tSm, w: FontWeight.w500, color: Tk.muted)),
        const SizedBox(height: Tk.s2),
        DropdownButtonFormField<T>(
          initialValue: value,
          isExpanded: true,
          items: items,
          onChanged: onChanged,
          style: flowText(Tk.tSm),
          decoration: InputDecoration(
            isDense: true,
            filled: true,
            fillColor: Tk.surface,
            constraints: const BoxConstraints(minHeight: Tk.control),
            contentPadding: const EdgeInsets.symmetric(horizontal: Tk.s3, vertical: 13),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(Tk.rMd), borderSide: const BorderSide(color: Tk.borderStrong)),
            enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(Tk.rMd), borderSide: const BorderSide(color: Tk.borderStrong)),
          ),
        ),
      ]);

  @override
  Widget build(BuildContext context) {
    final type = _type;
    final needs = (type?['minAttachments'] as num?)?.toInt() ?? 0;
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).pop()),
      ),
      body: ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
        Padding(padding: const EdgeInsets.only(bottom: Tk.s4), child: Text(t('newTitle'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68))),
        FlowCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            _dropdown<String>(
              label: t('chooseType'),
              value: type?['code'] as String?,
              items: [for (final x in widget.types) DropdownMenuItem(value: x['code'] as String, child: Text(_typeName(x)))],
              onChanged: (c) => setState(() { _type = widget.types.firstWhere((x) => x['code'] == c); for (final v in _values.values) { v.clear(); } }),
            ),
            const SizedBox(height: Tk.s4),
            _dropdown<String>(
              label: t('chooseFactory'),
              value: _siteId,
              items: [for (final s in widget.sites) DropdownMenuItem(value: s['id'] as String, child: Text('${t.isAr ? s['nameAr'] : s['nameEn']}'))],
              onChanged: (v) => setState(() => _siteId = v),
            ),
            if (type != null) ...[
              const SizedBox(height: Tk.s4),
              if (widget.canOnBehalf) ...[
                FlowCard(
                  padding: const EdgeInsets.symmetric(horizontal: Tk.s4),
                  child: ActionTile(
                    icon: LucideIcons.userPlus,
                    label: _onBehalfId == null ? t('g.onBehalf') : '${t('g.onBehalf')} ✓',
                    onTap: () async {
                      final id = await pickPerson(context, title: t('g.onBehalf'));
                      if (id != null && mounted) setState(() => _onBehalfId = id);
                    },
                  ),
                ),
                const SizedBox(height: Tk.s4),
              ],
              FlowField(label: t('summaryLabel'), controller: _summary, rtlAware: true),
              const SizedBox(height: Tk.s4),
              Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Expanded(flex: 2, child: FlowField(label: '${t('amount')}${(type['formSchema'] as Map<String, dynamic>)['amountRequired'] == true ? '' : ' (${t('optional')})'}', controller: _amount, keyboard: const TextInputType.numberWithOptions(decimal: true))),
                const SizedBox(width: Tk.s3),
                Expanded(child: FlowField(label: t('currencyLabel'), controller: _currency)),
              ]),
              for (final f in _fields) ...[
                const SizedBox(height: Tk.s4),
                if (f['type'] == 'select')
                  _dropdown<String>(
                    label: _fieldLabel(f),
                    value: (_values[f['key']]?.text.isEmpty ?? true) ? null : _values[f['key']]!.text,
                    items: [for (final o in (f['options'] as List<dynamic>? ?? const [])) DropdownMenuItem(value: '$o', child: Text(t('opt.$o') == 'opt.$o' ? '$o' : t('opt.$o')))],
                    onChanged: (v) => setState(() => (_values[f['key']] ??= TextEditingController()).text = v ?? ''),
                  )
                else if (f['type'] == 'date')
                  _DateField(label: _fieldLabel(f), controller: _values.putIfAbsent(f['key'] as String, TextEditingController.new))
                else
                  FlowField(
                    label: _fieldLabel(f),
                    controller: _values.putIfAbsent(f['key'] as String, TextEditingController.new),
                    rtlAware: f['type'] != 'number',
                    keyboard: f['type'] == 'number' ? const TextInputType.numberWithOptions(decimal: true) : (f['type'] == 'longtext' ? TextInputType.multiline : null),
                  ),
              ],
              if (needs > 0) Padding(padding: const EdgeInsets.only(top: Tk.s4), child: Text(t('needsAttach').replaceAll('{count}', '$needs'), style: flowText(Tk.tXs, color: Tk.muted, height: 1.5))),
              if (_error != null) Padding(padding: const EdgeInsets.only(top: Tk.s4), child: Text(_error!, style: flowText(Tk.tSm, color: Tk.danger))),
              const SizedBox(height: Tk.s5),
              Row(children: [
                Expanded(child: OutlinedButton(onPressed: _busy ? null : () => _save(false), child: Text(t('saveDraft')))),
                const SizedBox(width: Tk.s3),
                Expanded(child: FilledButton(onPressed: _busy ? null : () => _save(true), child: Text(t('saveAndSubmit')))),
              ]),
            ],
          ]),
        ),
      ]),
    );
  }
}

class _DateField extends StatelessWidget {
  const _DateField({required this.label, required this.controller});
  final String label;
  final TextEditingController controller;
  @override
  Widget build(BuildContext context) => GestureDetector(
        onTap: () async {
          final d = await showDatePicker(context: context, initialDate: DateTime.now(), firstDate: DateTime(2020), lastDate: DateTime(2100));
          if (d != null) controller.text = '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
        },
        child: AbsorbPointer(child: FlowField(label: label, controller: controller)),
      );
}
