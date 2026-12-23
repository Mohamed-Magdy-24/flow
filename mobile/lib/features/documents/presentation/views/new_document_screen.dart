import 'dart:async';

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/utils/numerals.dart';
import 'package:flow_mobile/features/documents/data/draft_autosave_store.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/new_document_cubit.dart';

/// New document form. The types, factories and fields all come from the server, so the same permissions and factory rules apply as on the web.
class NewDocumentScreen extends StatelessWidget {
  const NewDocumentScreen({super.key, required this.types, required this.sites, this.canOnBehalf = false, this.ownerId, this.autosaveStore = const SecureDraftAutosaveStore()});
  final bool canOnBehalf;
  final List<Map<String, dynamic>> types;
  final List<Map<String, dynamic>> sites;

  /// The signed-in account, so an autosaved form is only ever restored to
  /// the person who typed it.
  final String? ownerId;
  final DraftAutosaveStore autosaveStore;

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => NewDocumentCubit(context.read<DocumentRepository>()),
        child: _NewDocumentForm(types: types, sites: sites, canOnBehalf: canOnBehalf, ownerId: ownerId, autosaveStore: autosaveStore),
      );
}

class _NewDocumentForm extends StatefulWidget {
  const _NewDocumentForm({required this.types, required this.sites, required this.canOnBehalf, required this.ownerId, required this.autosaveStore});
  final bool canOnBehalf;
  final List<Map<String, dynamic>> types;
  final List<Map<String, dynamic>> sites;
  final String? ownerId;
  final DraftAutosaveStore autosaveStore;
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

  /// Inline refusals by field key ('summary', 'amount', 'currency', or a
  /// form field's key), shown under the field itself.
  final _errors = <String, String>{};
  final _fieldKeys = <String, GlobalKey>{};
  Timer? _autosaveTimer;
  bool _autosaved = false;

  Strings get t => context.read<LocaleCubit>().state;

  TextEditingController _controllerFor(String key) =>
      _values.putIfAbsent(key, () => TextEditingController()..addListener(_scheduleAutosave));

  GlobalKey _keyFor(String key) => _fieldKeys.putIfAbsent(key, GlobalKey.new);

  @override
  void initState() {
    super.initState();
    _siteId = widget.sites.isEmpty ? null : (widget.sites.firstWhere((s) => s['isDefault'] == true, orElse: () => widget.sites.first)['id'] as String);
    if (widget.types.length == 1) _type = widget.types.first;
    _summary.addListener(_scheduleAutosave);
    _currency.addListener(_scheduleAutosave);
    _restore();
  }

  @override
  void dispose() {
    _autosaveTimer?.cancel();
    for (final c in [_summary, _amount, _currency, ..._values.values]) {
      c.dispose();
    }
    super.dispose();
  }

  /// Puts back the non-sensitive part of a form this account left unfinished.
  Future<void> _restore() async {
    final draft = await widget.autosaveStore.read(widget.ownerId);
    if (draft == null || draft.isEmpty || !mounted) return;
    // Typing that started before the restore landed wins over the copy.
    if (_summary.text.trim().isNotEmpty || _values.values.any((c) => c.text.trim().isNotEmpty)) return;
    setState(() {
      final type = widget.types.where((x) => x['code'] == draft.typeCode).firstOrNull;
      if (type != null) _type = type;
      if (widget.sites.any((s) => s['id'] == draft.siteId)) _siteId = draft.siteId;
      _summary.text = draft.summary;
      if (draft.currency.trim().isNotEmpty) _currency.text = draft.currency;
      for (final e in draft.values.entries) {
        _controllerFor(e.key).text = e.value;
      }
      _autosaved = true;
    });
  }

  /// Keeps the non-sensitive part of the form on the device as it is typed,
  /// debounced so a keystroke is not a keystore write. Figures and the
  /// on-behalf person are never written (see [autosavableValues]).
  void _scheduleAutosave() {
    _autosaveTimer?.cancel();
    _autosaveTimer = Timer(const Duration(milliseconds: 600), () async {
      final draft = LocalDraft(
        typeCode: _type?['code'] as String?,
        siteId: _siteId,
        summary: _summary.text,
        currency: _currency.text.trim().toUpperCase(),
        values: autosavableValues(_fields, {for (final e in _values.entries) e.key: e.value.text}),
        savedAt: DateTime.now(),
      );
      if (draft.isEmpty) {
        await widget.autosaveStore.clear(widget.ownerId);
        if (mounted && _autosaved) setState(() => _autosaved = false);
        return;
      }
      await widget.autosaveStore.write(widget.ownerId, draft);
      if (mounted && !_autosaved) setState(() => _autosaved = true);
    });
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

  /// Checks the form where the person can see it: every refusal lands under
  /// its own field, and the first one is scrolled into view. Numbers typed
  /// with Arabic digits are read as the number they are.
  bool _validate() {
    final type = _type!;
    final errors = <String, String>{};
    final summary = _summary.text.trim();
    if (summary.isEmpty) {
      errors['summary'] = 'errors.field.required';
    } else if (summary.length < 3) {
      errors['summary'] = 'errors.field.invalid';
    }
    final amount = normalizeNumerals(_amount.text.trim());
    final amountRequired = (type['formSchema'] as Map<String, dynamic>)['amountRequired'] == true;
    if (amount.isEmpty) {
      if (amountRequired) errors['amount'] = 'errors.field.required';
    } else if (!RegExp(r'^\d{1,16}(\.\d{1,2})?$').hasMatch(amount)) {
      errors['amount'] = 'errors.field.invalid';
    }
    if (amount.isNotEmpty && !RegExp(r'^[A-Za-z]{3}$').hasMatch(_currency.text.trim())) {
      errors['currency'] = 'errors.field.invalid';
    }
    for (final f in _fields) {
      final key = '${f['key']}';
      final raw = (_values[key]?.text ?? '').trim();
      if (raw.isEmpty) {
        if (f['required'] == true) errors[key] = 'errors.field.required';
      } else if (f['type'] == 'number' && parseLocalizedNumber(raw) == null) {
        errors[key] = 'errors.field.invalid';
      }
    }
    setState(() {
      _errors
        ..clear()
        ..addAll(errors);
    });
    if (errors.isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        final ctx = _fieldKeys[errors.keys.first]?.currentContext;
        if (ctx != null) Scrollable.ensureVisible(ctx, alignment: 0.15, duration: const Duration(milliseconds: 200));
      });
    }
    return errors.isEmpty;
  }

  String? _errorFor(String key, NewDocumentState state) {
    final local = _errors[key];
    if (local != null) return t(local);
    final reason = state.fieldErrors[key];
    if (reason == null) return null;
    final sentence = t('errors.field.$reason');
    return sentence == 'errors.field.$reason' ? t('errors.field.invalid') : sentence;
  }

  Future<void> _save(bool submit) async {
    final type = _type;
    if (type == null || _siteId == null) return;
    if (!_validate()) return;
    final payload = <String, dynamic>{};
    for (final f in _fields) {
      final raw = (_values[f['key']]?.text ?? '').trim();
      if (raw.isEmpty) continue;
      payload['${f['key']}'] = f['type'] == 'number' ? parseLocalizedNumber(raw) ?? raw : raw;
    }
    final amount = normalizeNumerals(_amount.text.trim());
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
    // The paper exists now; the on-device copy has done its job.
    _autosaveTimer?.cancel();
    await widget.autosaveStore.clear(widget.ownerId);
    if (!mounted) return;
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
      body: ListView(padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8 + MediaQuery.viewInsetsOf(context).bottom), children: [
        Padding(padding: const EdgeInsets.only(bottom: Tk.s4), child: Text(t('newTitle'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68))),
        FlowCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            _dropdown<String>(
              label: t('chooseType'),
              value: type?['code'] as String?,
              items: [for (final x in widget.types) DropdownMenuItem(value: x['code'] as String, child: Text(_typeName(x)))],
              onChanged: (c) { setState(() { _type = widget.types.firstWhere((x) => x['code'] == c); for (final v in _values.values) { v.clear(); } _errors.clear(); }); _scheduleAutosave(); },
            ),
            const SizedBox(height: Tk.s4),
            _dropdown<String>(
              label: t('chooseFactory'),
              value: _siteId,
              items: [for (final s in widget.sites) DropdownMenuItem(value: s['id'] as String, child: Text('${t.isAr ? s['nameAr'] : s['nameEn']}'))],
              onChanged: (v) { setState(() => _siteId = v); _scheduleAutosave(); },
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
              FlowField(key: _keyFor('summary'), label: t('summaryLabel'), controller: _summary, rtlAware: true, errorText: _errorFor('summary', state), onChanged: (_) { if (_errors.remove('summary') != null) setState(() {}); }),
              const SizedBox(height: Tk.s4),
              Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Expanded(flex: 2, child: FlowField(key: _keyFor('amount'), label: '${t('amount')}${(type['formSchema'] as Map<String, dynamic>)['amountRequired'] == true ? '' : ' (${t('optional')})'}', controller: _amount, keyboard: const TextInputType.numberWithOptions(decimal: true), errorText: _errorFor('amount', state), onChanged: (_) { if (_errors.remove('amount') != null) setState(() {}); })),
                const SizedBox(width: Tk.s3),
                Expanded(child: FlowField(key: _keyFor('currency'), label: t('currencyLabel'), controller: _currency, errorText: _errorFor('currency', state), onChanged: (_) { if (_errors.remove('currency') != null) setState(() {}); })),
              ]),
              for (final (index, f) in _fields.indexed) ...[
                const SizedBox(height: Tk.s4),
                if (f['type'] == 'select')
                  _dropdown<String>(
                    label: _fieldLabel(f),
                    value: (_values[f['key']]?.text.isEmpty ?? true) ? null : _values[f['key']]!.text,
                    items: [for (final o in (f['options'] as List<dynamic>? ?? const [])) DropdownMenuItem(value: '$o', child: Text(t('opt.$o') == 'opt.$o' ? '$o' : t('opt.$o')))],
                    onChanged: (v) { setState(() { _controllerFor('${f['key']}').text = v ?? ''; _errors.remove('${f['key']}'); }); _scheduleAutosave(); },
                  )
                else if (f['type'] == 'date')
                  _DateField(label: _fieldLabel(f), controller: _controllerFor('${f['key']}'))
                else
                  FlowField(
                    key: _keyFor('${f['key']}'),
                    label: _fieldLabel(f),
                    controller: _controllerFor('${f['key']}'),
                    rtlAware: f['type'] != 'number',
                    maxLines: f['type'] == 'longtext' ? 4 : 1,
                    // Next walks the form from the keyboard; the last field
                    // offers Done instead of a Next to nowhere.
                    textInputAction: f['type'] == 'longtext'
                        ? TextInputAction.newline
                        : index == _fields.length - 1
                            ? TextInputAction.done
                            : TextInputAction.next,
                    errorText: _errorFor('${f['key']}', state),
                    onChanged: (_) { if (_errors.remove('${f['key']}') != null) setState(() {}); },
                    keyboard: f['type'] == 'number' ? const TextInputType.numberWithOptions(decimal: true) : (f['type'] == 'longtext' ? TextInputType.multiline : null),
                  ),
                if (_errorFor('${f['key']}', state) != null && (f['type'] == 'select' || f['type'] == 'date'))
                  Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text(_errorFor('${f['key']}', state)!, style: flowText(Tk.tXs, color: Palette.danger))),
              ],
              if (needs > 0) Padding(padding: const EdgeInsets.only(top: Tk.s4), child: Text(t('needsAttach').replaceAll('{count}', '$needs'), style: flowText(Tk.tXs, color: Palette.muted, height: 1.5))),
              if (_autosaved)
                Padding(
                  padding: const EdgeInsets.only(top: Tk.s4),
                  child: Row(children: [
                    Icon(LucideIcons.check, size: 14, color: Palette.muted),
                    const SizedBox(width: Tk.s2),
                    Text(t('saved'), style: flowText(Tk.tXs, color: Palette.muted)),
                  ]),
                ),
              // A refusal that names its fields is already shown under each
              // one; the sentence at the bottom is for the rest.
              if (state.errorKey != null && state.fieldErrors.isEmpty) Padding(padding: const EdgeInsets.only(top: Tk.s4), child: Text(t(state.errorKey!), style: flowText(Tk.tSm, color: Palette.danger))),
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
    // An autosaved draft restored after this field was built writes the
    // controller from outside; the shown date follows it.
    widget.controller.addListener(_syncShown);
  }

  void _syncShown() {
    final next = _read(widget.controller.text);
    if (_shown.text != next && mounted) setState(() => _shown.text = next);
  }

  String _read(String text) {
    final d = DateTime.tryParse(text);
    return d == null ? '' : formatDate(d, isAr: context.read<LocaleCubit>().state.isAr);
  }

  @override
  void dispose() {
    widget.controller.removeListener(_syncShown);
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
