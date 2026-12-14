import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/new_document_cubit.dart';

/// New document form. The types, factories and fields all come from the server, so the same permissions and factory rules apply as on the web.
class NewDocumentScreen extends StatelessWidget {
  const NewDocumentScreen({super.key, required this.types, required this.sites, this.canOnBehalf = false});
  final bool canOnBehalf;
  final List<Map<String, dynamic>> types;
  final List<Map<String, dynamic>> sites;

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => NewDocumentCubit(context.read<DocumentRepository>()),
        child: _NewDocumentForm(types: types, sites: sites, canOnBehalf: canOnBehalf),
      );
}

class _NewDocumentForm extends StatefulWidget {
  const _NewDocumentForm({required this.types, required this.sites, required this.canOnBehalf});
  final bool canOnBehalf;
  final List<Map<String, dynamic>> types;
  final List<Map<String, dynamic>> sites;
  @override
  State<_NewDocumentForm> createState() => _NewDocumentFormState();
}

class _NewDocumentFormState extends State<_NewDocumentForm> {
  Map<String, dynamic>? _type;
  String? _siteId;
  String? _onBehalfId;
  final _summary = TextEditingController();
  final _amount = TextEditingController();
  final _currency = TextEditingController(text: 'EGP');
  final _values = <String, TextEditingController>{};

  Strings get t => context.read<LocaleCubit>().state;

  @override
  void initState() {
    super.initState();
    _siteId = widget.sites.isEmpty ? null : (widget.sites.firstWhere((s) => s['isDefault'] == true, orElse: () => widget.sites.first)['id'] as String);
    if (widget.types.length == 1) _type = widget.types.first;
  }

  List<Map<String, dynamic>> get _fields => ((_type?['formSchema'] as Map<String, dynamic>?)?['fields'] as List<dynamic>? ?? const []).cast<Map<String, dynamic>>();

  /// A field's label is the type's own text for this language when the type carries it, and
  /// otherwise the catalogue entry its key names. The demo types ship a key and no per-language
  /// text, so printing the key raw put `forms.pr.description` on the form under Arabic chrome;
  /// the web reads the same key through its catalogue and shows "What is needed" / "المطلوب".
  ///
  /// When the type has no text and the catalogue has no entry, the label is left empty on purpose.
  /// A key on screen looks plausible and ships; a missing label looks wrong and gets fixed, and the
  /// log names the type and the field so it can be found without opening every form.
  String _fieldLabel(Map<String, dynamic> f) {
    final own = '${(t.isAr ? f['labelAr'] : f['labelEn']) ?? ''}'.trim();
    if (own.isNotEmpty) return own;
    final key = '${f['labelKey'] ?? ''}'.trim();
    final word = key.isEmpty ? '' : t(key);
    if (word.isNotEmpty && word != key) return word;
    debugPrint('MISSING FIELD LABEL: type=${_type?['code']} field=${f['key']} '
        'key=${key.isEmpty ? '(none)' : key} - the type carries no ${t.isAr ? 'Arabic' : 'English'} '
        'label and the catalogue has no entry, so the field is shown without one');
    return '';
  }

  String _typeName(Map<String, dynamic> x) => '${t.isAr ? x['nameAr'] : x['nameEn']}';

  Future<void> _save(bool submit) async {
    final type = _type;
    if (type == null || _siteId == null) return;
    final payload = <String, dynamic>{};
    for (final f in _fields) {
      final raw = (_values[f['key']]?.text ?? '').trim();
      if (raw.isEmpty) continue;
      payload['${f['key']}'] = f['type'] == 'number' ? num.tryParse(raw) ?? raw : raw;
    }
    final amount = _amount.text.trim();
    final notice = context.read<NoticeCubit>();
    final outcome = await context.read<NewDocumentCubit>().save(
          DocumentDraft(
            typeCode: '${type['code']}',
            siteId: _siteId!,
            onBehalfOfId: _onBehalfId,
            summary: _summary.text.trim(),
            amount: amount.isEmpty ? null : amount,
            currency: amount.isEmpty ? null : _currency.text.trim().toUpperCase(),
            payload: payload,
          ),
          submit: submit,
        );
    if (outcome == null || !mounted) return;
    if (outcome.submitFailed) {
      // The draft exists; open it so nothing is created twice.
      final needs = (type['minAttachments'] as num?)?.toInt() ?? 0;
      if (needs > 0) notice.show('needsAttach', args: {'count': '$needs'});
    }
    Navigator.of(context).pop(outcome.draftId);
  }

  Widget _dropdown<T>({required String label, required T? value, required List<DropdownMenuItem<T>> items, required ValueChanged<T?> onChanged}) =>
      Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(label, style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted)),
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
            fillColor: Palette.surface,
            constraints: const BoxConstraints(minHeight: Tk.control),
            contentPadding: const EdgeInsets.symmetric(horizontal: Tk.s3, vertical: 13),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(Tk.rMd), borderSide: BorderSide(color: Palette.borderStrong)),
            enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(Tk.rMd), borderSide: BorderSide(color: Palette.borderStrong)),
          ),
        ),
      ]);

  @override
  Widget build(BuildContext context) => BlocBuilder<NewDocumentCubit, NewDocumentState>(builder: (context, state) => _page(context, state));

  Widget _page(BuildContext context, NewDocumentState state) {
    context.watch<LocaleCubit>(); // rebuild when the language changes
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
              if (needs > 0) Padding(padding: const EdgeInsets.only(top: Tk.s4), child: Text(t('needsAttach').replaceAll('{count}', '$needs'), style: flowText(Tk.tXs, color: Palette.muted, height: 1.5))),
              if (state.errorKey != null) Padding(padding: const EdgeInsets.only(top: Tk.s4), child: Text(t(state.errorKey!), style: flowText(Tk.tSm, color: Palette.danger))),
              const SizedBox(height: Tk.s5),
              Row(children: [
                Expanded(child: OutlinedButton(onPressed: state.busy ? null : () => _save(false), child: Text(t('saveDraft')))),
                const SizedBox(width: Tk.s3),
                Expanded(child: FilledButton(onPressed: state.busy ? null : () => _save(true), child: Text(t('saveAndSubmit')))),
              ]),
            ],
          ]),
        ),
      ]),
    );
  }
}

/// A date-typed field.
///
/// Two values, on purpose. The controller the form submits holds the ISO calendar day the server stores,
/// and the text the person reads is the app's own date shape - ١٤/١٢/٢٠٢٦ in Arabic, 14 Dec 2026 in
/// English, day and month padded. Showing the raw 2026-12-31 here is what the web fixed on its own date
/// fields: a paper then carries one date in the reader's format and another as a machine string, and the
/// reader has to work out whether they are the same kind of thing.
class _DateField extends StatefulWidget {
  const _DateField({required this.label, required this.controller});
  final String label;
  final TextEditingController controller;
  @override
  State<_DateField> createState() => _DateFieldState();
}

class _DateFieldState extends State<_DateField> {
  final _shown = TextEditingController();

  @override
  void initState() {
    super.initState();
    _shown.text = _read(widget.controller.text);
  }

  String _read(String text) {
    final d = DateTime.tryParse(text);
    return d == null ? '' : formatDate(d, isAr: context.read<LocaleCubit>().state.isAr);
  }

  @override
  void dispose() {
    _shown.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isAr = context.watch<LocaleCubit>().state.isAr;
    return GestureDetector(
      onTap: () async {
        final d = await showDatePicker(context: context, initialDate: DateTime.now(), firstDate: DateTime(2020), lastDate: DateTime(2100));
        if (d == null) return;
        widget.controller.text = isoDate(d);
        setState(() => _shown.text = formatDate(d, isAr: isAr));
      },
      child: AbsorbPointer(child: FlowField(label: widget.label, controller: _shown)),
    );
  }
}
