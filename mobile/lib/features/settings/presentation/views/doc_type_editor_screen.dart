import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/doc_type_editor_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen.dart';

/// One editable form field row.
class _F {
  _F(Map<String, dynamic> f)
      : key = TextEditingController(text: '${f['key'] ?? ''}'),
        en = TextEditingController(text: '${f['labelEn'] ?? f['key'] ?? ''}'),
        ar = TextEditingController(text: '${f['labelAr'] ?? f['key'] ?? ''}'),
        options = TextEditingController(text: ((f['options'] as List?) ?? const []).join(',')),
        type = '${f['type'] ?? 'text'}',
        required = f['required'] == true,
        labelKey = '${f['labelKey'] ?? ''}',
        maxLength = (f['maxLength'] as num?)?.toInt();
  final TextEditingController key, en, ar, options;
  String type;
  bool required;
  final String labelKey;
  final int? maxLength;
}

/// The full document-type editor, same rules as the web page: identity, who creates it, the approval cycle and the form fields.
/// Saving an existing type sends the whole definition; the server keeps the running cycle for documents already in review (workflow versioning).
class DocTypeEditorScreen extends StatelessWidget {
  const DocTypeEditorScreen({super.key, this.typeId});
  final String? typeId;

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => DocTypeEditorCubit(context.read<AdminRepository>(), context.read<ProfileRepository>(), context.read<NoticeCubit>(), typeId),
        child: _DocTypeEditorForm(typeId: typeId),
      );
}

class _DocTypeEditorForm extends StatefulWidget {
  const _DocTypeEditorForm({required this.typeId});
  final String? typeId;
  @override
  State<_DocTypeEditorForm> createState() => _DocTypeEditorFormState();
}

class _DocTypeEditorFormState extends State<_DocTypeEditorForm> {
  static const _fieldTypes = ['text', 'longtext', 'number', 'date', 'select'];

  int _inFlight = 0;
  List<String> _roles = const [];

  final _code = TextEditingController();
  final _nameEn = TextEditingController();
  final _nameAr = TextEditingController();
  bool _enabled = true, _amountRequired = false, _requiresSignature = false, _allowSelfPayment = false;
  List<String> _approvalFields = const ['amount', 'currency', 'summary'];
  List<dynamic> _statuses = const [];
  List<dynamic> _signaturePlacements = const [];
  List<Map<String, dynamic>> _slots = [];
  List<Map<String, dynamic>> _people = [];
  int _minAttachments = 0;
  final _minAttachmentsCtl = TextEditingController();
  String _terminal = 'APPROVED';
  final Set<String> _creatorRoles = {'standard_user'};
  List<Map<String, dynamic>> _steps = [
    {'roleCode': 'dept_manager', 'actionKind': 'approve', 'returnTo': 'creator', 'requiresSignature': false},
  ];
  List<_F> _fields = [];
  bool _saving = false;
  bool _templateBusy = false;
  List<Map<String, dynamic>> _templateFields = const [];
  bool _templateOcr = false;

  Strings get t => context.read<LocaleCubit>().state;
  bool get _creating => widget.typeId == null;

  /// Fills the form from the definition the cubit loaded (once).
  void _apply(DocTypeEditorData data) {
    _roles = data.roles;
    _people = data.people;
    final d = data.definition;
    if (d == null) return;
    _code.text = '${d['code']}';
    _nameEn.text = '${d['nameEn']}';
    _nameAr.text = '${d['nameAr']}';
    _enabled = d['enabled'] != false;
    _amountRequired = (d['formSchema'] as Map<String, dynamic>?)?['amountRequired'] == true;
    _minAttachments = (d['minAttachments'] as num?)?.toInt() ?? 0;
    _minAttachmentsCtl.text = '$_minAttachments';
    _terminal = '${d['terminalState'] ?? 'APPROVED'}';
    _creatorRoles
      ..clear()
      ..addAll(((d['creatorRoles'] as List?) ?? const []).cast<String>());
    _requiresSignature = d['requiresSignature'] == true;
    _allowSelfPayment = d['allowSelfPayment'] == true;
    _approvalFields = ((d['approvalFields'] as List?) ?? const ['amount', 'currency', 'summary']).cast<String>();
    _statuses = (d['statuses'] as List?) ?? const [];
    _signaturePlacements = (d['signaturePlacements'] as List?) ?? const [];
    _slots = [for (final x in (d['attachmentSlots'] as List? ?? const [])) Map<String, dynamic>.from(x as Map)];
    _steps = [
      for (final raw in (d['steps'] as List? ?? const []))
        {
          'roleCode': (raw as Map)['roleCode'],
          'assigneeUserId': raw['assigneeUserId'],
          'assigneeName': raw['assigneeName'],
          'resolver': raw['resolver'] ?? 'fixed_role',
          'actionKind': '${raw['actionKind']}',
          'returnTo': '${raw['returnTo'] ?? 'creator'}',
          'requiresSignature': raw['requiresSignature'] == true,
        }
    ];
    _fields = [for (final f in (((d['formSchema'] as Map?)?['fields'] as List?) ?? const [])) _F((f as Map).cast<String, dynamic>())];
    _inFlight = (d['inFlight'] as num?)?.toInt() ?? 0;
  }

  static String _resolver(String role) => role == 'dept_manager' ? 'creator_department_manager' : role == 'factory_manager' ? 'creator_factory_manager' : 'fixed_role';

  bool get _fieldsValid {
    final keys = _fields.map((f) => f.key.text.trim()).toList();
    return _fields.every((f) => RegExp(r'^[a-z][a-zA-Z0-9]*$').hasMatch(f.key.text.trim()) && f.en.text.trim().isNotEmpty && f.ar.text.trim().isNotEmpty && (f.type != 'select' || f.options.text.split(',').where((x) => x.trim().isNotEmpty).isNotEmpty)) && keys.toSet().length == keys.length;
  }

  bool get _valid =>
      (!_creating || RegExp(r'^[A-Z]{2,6}$').hasMatch(_code.text.trim())) &&
      _nameEn.text.trim().length >= 2 &&
      _nameAr.text.trim().length >= 2 &&
      _steps.isNotEmpty &&
      _creatorRoles.isNotEmpty &&
      _fieldsValid;

  /// Photograph or pick the printed paper (or its PDF/scan): the server reads its labels
  /// and empty boxes and proposes the field map, shown here to check before confirming.
  Future<void> _uploadTemplate() async {
    final typeId = widget.typeId;
    if (typeId == null || _templateBusy) return;
    final repository = context.read<AdminRepository>();
    fp.PlatformFile? picked;
    try {
      picked = await fp.FilePicker.pickFile(type: fp.FileType.custom, allowedExtensions: const ['pdf', 'png', 'jpg', 'jpeg']);
    } catch (_) {
      return;
    }
    if (picked == null || !mounted) return;
    setState(() => _templateBusy = true);
    try {
      final result = await repository.uploadPdfTemplate(typeId, picked.name, await picked.readAsBytes());
      if (!mounted) return;
      setState(() {
        _templateFields = [for (final f in (result['fields'] as List? ?? const [])) Map<String, dynamic>.from(f as Map)];
        _templateOcr = result['ocr'] == true;
      });
    } catch (error) {
      if (mounted) context.read<NoticeCubit>().fail(error);
    } finally {
      if (mounted) setState(() => _templateBusy = false);
    }
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    final body = {
      'nameEn': _nameEn.text.trim(),
      'nameAr': _nameAr.text.trim(),
      'creatorRoles': _creatorRoles.toList(),
      'amountRequired': _amountRequired,
      'minAttachments': _minAttachments,
      'enabled': _enabled,
      'terminalState': _terminal,
      'requiresSignature': _requiresSignature,
      'allowSelfPayment': _allowSelfPayment,
      'approvalFields': _approvalFields,
      'attachmentSlots': _slots,
      'signaturePlacements': _signaturePlacements,
      'statuses': [
        for (final x in _statuses)
          if (x is Map) {'code': x['code'], 'nameEn': x['nameEn'], 'nameAr': x['nameAr']}
      ],
      'fields': [
        for (final f in _fields)
          {
            'key': f.key.text.trim(),
            'type': f.type,
            'required': f.required,
            'labelKey': f.labelKey.isEmpty ? 'custom.${f.key.text.trim()}' : f.labelKey,
            'labelEn': f.en.text.trim(),
            'labelAr': f.ar.text.trim(),
            if (f.type == 'select') 'options': f.options.text.split(',').map((x) => x.trim()).where((x) => x.isNotEmpty).toList(),
            if (f.maxLength != null) 'maxLength': f.maxLength,
          },
      ],
      'steps': [
        for (final s in _steps)
          {
            'roleCode': s['assigneeUserId'] == null ? s['roleCode'] : null,
            'assigneeUserId': s['assigneeUserId'],
            'resolver': s['assigneeUserId'] == null ? _resolver('${s['roleCode']}') : 'fixed_role',
            'actionKind': s['actionKind'],
            'returnTo': s['returnTo'] ?? 'creator',
            'requiresSignature': s['requiresSignature'] == true,
          }
      ],
    };
    final ok = await context.read<DocTypeEditorCubit>().save(body, code: _code.text.trim());
    if (!mounted) return;
    if (ok) {
      Navigator.of(context).pop(true);
    } else {
      setState(() => _saving = false);
    }
  }

  List<T> _move<T>(List<T> arr, int i, int d) {
    final j = i + d;
    if (j < 0 || j >= arr.length) return arr;
    final next = [...arr];
    final tmp = next[i];
    next[i] = next[j];
    next[j] = tmp;
    return next;
  }

  Widget _label(String s, [String? hint]) => Padding(padding: const EdgeInsets.only(top: Tk.s3, bottom: Tk.s2), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(s, style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted)),
        if (hint != null) Text(hint, style: flowText(Tk.tXs, color: Palette.subtle, height: 1.4)),
      ]));

  Widget _dropdown(String label, String value, List<(String, String)> options, void Function(String) onPick) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(label, style: flowText(Tk.tXs, color: Palette.muted)),
        DropdownButton<String>(isExpanded: true, value: value, items: [for (final o in options) DropdownMenuItem(value: o.$1, child: Text(o.$2, style: flowText(Tk.tSm)))], onChanged: (v) => onPick(v!)),
      ]);

  @override
  Widget build(BuildContext context) => BlocConsumer<DocTypeEditorCubit, ResourceState<DocTypeEditorData>>(
        listenWhen: (a, b) => b is ResourceLoaded<DocTypeEditorData> && a is! ResourceLoaded<DocTypeEditorData>,
        listener: (context, state) => setState(() => _apply((state as ResourceLoaded<DocTypeEditorData>).data)),
        builder: (context, state) => _page(context, state),
      );

  Widget _page(BuildContext context, ResourceState<DocTypeEditorData> state) {
    context.watch<LocaleCubit>();
    return Scaffold(
      appBar: FlowTopBar(leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).pop())),
      body: state is! ResourceLoaded<DocTypeEditorData>
          ? Center(child: state is! ResourceFailed<DocTypeEditorData> ? const FlowLoading(size: 64) : Text(state.failure.sentence(t), style: flowText(Tk.tSm, color: Palette.muted)))
          : ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
              Text(_creating ? t('docadmin.new') : '${_code.text} · ${t.isAr ? (_nameAr.text.trim().isEmpty ? _nameEn.text : _nameAr.text) : (_nameEn.text.trim().isEmpty ? _nameAr.text : _nameEn.text)}', style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
              const SizedBox(height: Tk.s4),
              FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                if (_creating) FlowField(label: t('docadmin.code'), controller: _code, hint: t('docadmin.codeHint'), onChanged: (_) => setState(() {})),
                FlowField(label: t('docadmin.nameEn'), controller: _nameEn, onChanged: (_) => setState(() {})),
                const SizedBox(height: Tk.s3),
                FlowField(label: t('docadmin.nameAr'), controller: _nameAr, rtlAware: true, onChanged: (_) => setState(() {})),
                Material(type: MaterialType.transparency, child: SwitchListTile(contentPadding: EdgeInsets.zero, title: Text(t('docadmin.enabled'), style: flowText(Tk.tSm)), value: _enabled, onChanged: (v) => setState(() => _enabled = v))),
                Material(type: MaterialType.transparency, child: SwitchListTile(contentPadding: EdgeInsets.zero, title: Text(t('docadmin.amountRequired'), style: flowText(Tk.tSm)), value: _amountRequired, onChanged: (v) => setState(() => _amountRequired = v))),
                Material(type: MaterialType.transparency, child: SwitchListTile(contentPadding: EdgeInsets.zero, title: Text(t('docadmin.requiresSignature'), style: flowText(Tk.tSm)), value: _requiresSignature, onChanged: (v) => setState(() => _requiresSignature = v))),
                Material(type: MaterialType.transparency, child: SwitchListTile(contentPadding: EdgeInsets.zero, title: Text(t('docadmin.allowSelfPayment'), style: flowText(Tk.tSm)), value: _allowSelfPayment, onChanged: (v) => setState(() => _allowSelfPayment = v))),
                // The web asks for this as a number between 0 and 20, so the phone asks the same way:
                // a slider with no visible value left the person unable to read what they had set.
                FlowField(
                  label: t('docadmin.minAttachments'),
                  controller: _minAttachmentsCtl,
                  keyboard: TextInputType.number,
                  textAlign: t.isAr ? TextAlign.right : TextAlign.left,
                  onChanged: (v) => setState(() => _minAttachments = (int.tryParse(v.trim()) ?? 0).clamp(0, 20)),
                ),
                Padding(
                  padding: const EdgeInsets.only(top: Tk.s1),
                  child: Text(t('docadmin.minAttachmentsHint'), style: flowText(Tk.tXs, color: Palette.muted, height: 1.4)),
                ),
                _label(t('docadmin.creators'), t('docadmin.creatorsHint')),
                if (_creatorRoles.contains('standard_user'))
                  Padding(
                    padding: const EdgeInsets.only(top: Tk.s1),
                    child: Text(t('docadmin.standardCreatorHint'), style: flowText(Tk.tXs, color: Palette.muted, height: 1.4)),
                  ),
                // The web lists the roles as a column of checkboxes, one per line, so the phone does
                // too: twelve chips wrapping into a staircase of different widths was hard to scan.
                // The web lays these out as a grid - three columns above 900px, two below - so at
                // phone width it is two columns, not the one-per-row column I had.
                LayoutBuilder(builder: (context, box) {
                  // One column on a foldable, two on a phone, three on a tablet.
                  final cols = (box.maxWidth / 220).floor().clamp(1, 3);
                  final columnWidth = (box.maxWidth - Tk.s2 * (cols - 1)) / cols;
                  return Wrap(spacing: Tk.s2, children: [
                    for (final r in _roles)
                      SizedBox(
                        width: columnWidth,
                        child: Material(type: MaterialType.transparency, child: CheckboxListTile(
                          contentPadding: EdgeInsets.zero,
                          dense: true,
                          // The tick sits against the row's right edge, as it does on the web;
                          // in RTL that is the leading edge, so this stays `leading`.
                          controlAffinity: ListTileControlAffinity.leading,
                          title: Text(t('roles.$r'), style: flowText(Tk.tSm), maxLines: 2, overflow: TextOverflow.ellipsis),
                          value: _creatorRoles.contains(r),
                          onChanged: (v) => setState(() => v == true ? _creatorRoles.add(r) : _creatorRoles.remove(r)),
                        )),
                      ),
                  ]);
                }),
              ])),
              if (!_creating) ...[
                const SizedBox(height: Tk.s3),
                FlowCard(
                  child: ActionTile(
                    icon: LucideIcons.workflow,
                    label: t('canvas.cycles'),
                    onTap: () => Navigator.of(context).push(flowRoute((_) => CycleBoardScreen(typeCode: _code.text, title: '${_code.text} · ${t.isAr ? _nameAr.text : _nameEn.text}'))),
                  ),
                ),
              ],
              const SizedBox(height: Tk.s3),
              FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(t('docadmin.steps'), style: flowText(Tk.tMd, w: FontWeight.w600)),
                if (!_creating && _inFlight > 0) Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text(t('docadmin.newCycleNote').replaceAll('{count}', '$_inFlight'), style: flowText(Tk.tXs, color: Palette.muted, height: 1.5))),
                for (var i = 0; i < _steps.length; i++)
                  Padding(
                    padding: const EdgeInsets.only(top: Tk.s3),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [
                        Text(t('docadmin.stage').replaceAll('{n}', '${i + 1}'), style: flowText(Tk.tSm, w: FontWeight.w600)),
                        const Spacer(),
                        RoundIconButton(icon: LucideIcons.arrowUp, tooltip: t('docadmin.up'), onPressed: () => setState(() => _steps = _move(_steps, i, -1))),
                        RoundIconButton(icon: LucideIcons.arrowDown, tooltip: t('docadmin.down'), onPressed: () => setState(() => _steps = _move(_steps, i, 1))),
                        RoundIconButton(icon: LucideIcons.trash2, tooltip: t('docadmin.remove'), onPressed: _steps.length == 1 ? () {} : () => setState(() => _steps.removeAt(i))),
                      ]),
                      _dropdown(t('docadmin.holder'), _steps[i]['assigneeUserId'] == null ? 'role' : 'person',
                          [('role', t('docadmin.holderRole')), ('person', t('docadmin.holderPerson'))], (v) => setState(() {
                                if (v == 'person') {
                                  _steps[i]['assigneeUserId'] = _people.isEmpty ? null : _people.first['id'];
                                  _steps[i]['assigneeName'] = _people.isEmpty ? null : _people.first['fullName'];
                                  _steps[i]['roleCode'] = null;
                                } else {
                                  _steps[i]['assigneeUserId'] = null;
                                  _steps[i]['roleCode'] = 'accounts_manager';
                                }
                              })),
                      if (_steps[i]['assigneeUserId'] != null)
                        _dropdown(
                            t('docadmin.person'),
                            '${_steps[i]['assigneeUserId']}',
                            [
                              if (!_people.any((u) => '${u['id']}' == '${_steps[i]['assigneeUserId']}'))
                                ('${_steps[i]['assigneeUserId']}', '${_steps[i]['assigneeName'] ?? _steps[i]['assigneeUserId']}'),
                              for (final u in _people) ('${u['id']}', '${u['fullName']}')
                            ],
                            (v) => setState(() {
                                  _steps[i]['assigneeUserId'] = v;
                                  _steps[i]['assigneeName'] = _people.where((u) => '${u['id']}' == v).map((u) => u['fullName']).firstOrNull;
                                }))
                      else
                        _dropdown(t('docadmin.role'), '${_steps[i]['roleCode']}', [for (final r in _roles) (r, t('roles.$r'))], (v) => setState(() => _steps[i]['roleCode'] = v)),
                      _dropdown(t('docadmin.action'), '${_steps[i]['actionKind']}', [('approve', t('docadmin.approve')), ('receive_and_approve', t('docadmin.receiveApprove'))], (v) => setState(() => _steps[i]['actionKind'] = v)),
                      _dropdown(t('docadmin.returnTo'), '${_steps[i]['returnTo'] ?? 'creator'}',
                          [('creator', t('docadmin.returnCreator')), ('accounts_admin', t('docadmin.returnAccountsAdmin'))],
                          (v) => setState(() => _steps[i]['returnTo'] = v)),
                      Material(
                          type: MaterialType.transparency,
                          child: SwitchListTile(
                              contentPadding: EdgeInsets.zero,
                              title: Text(t('docadmin.stageSignature'), style: flowText(Tk.tSm)),
                              value: _steps[i]['requiresSignature'] == true,
                              onChanged: (v) => setState(() => _steps[i]['requiresSignature'] = v))),
                    ]),
                  ),
                const SizedBox(height: Tk.s3),
                LayoutBuilder(builder: (context, box) {
                  final addStage = TextButton(onPressed: _steps.length >= 15 ? null : () => setState(() => _steps.add({'roleCode': 'accounts_manager', 'actionKind': 'approve', 'returnTo': 'creator', 'requiresSignature': false})), child: Text(t('docadmin.addStage')));
                  final terminal = _dropdown(t('docadmin.terminal'), _terminal, [('APPROVED', t('docadmin.terminalApproved')), ('AT_PURCHASING', t('docadmin.terminalPurchasing'))], (v) => setState(() => _terminal = v));
                  // Stacked when narrow so the dropdown keeps a usable width.
                  if (box.maxWidth < 420) return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [addStage, terminal]);
                  return Row(children: [addStage, const SizedBox(width: Tk.s3), Expanded(child: terminal)]);
                }),
              ])),

              const SizedBox(height: Tk.s3),
              FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(t('docadmin.slots'), style: flowText(Tk.tMd, w: FontWeight.w600)),
                Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text(t('docadmin.slotsHint'), style: flowText(Tk.tXs, color: Palette.muted, height: 1.5))),
                if (_slots.isEmpty) Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text(t('docadmin.noSlots'), style: flowText(Tk.tXs, color: Palette.muted, height: 1.5))),
                for (var i = 0; i < _slots.length; i++)
                  Padding(
                    padding: const EdgeInsets.only(top: Tk.s3),
                    child: Container(
                      padding: const EdgeInsets.all(Tk.s3),
                      decoration: BoxDecoration(border: Border.all(color: Palette.border), borderRadius: BorderRadius.circular(Tk.rMd)),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Row(children: [
                          Expanded(child: FlowField(label: t('docadmin.slotKey'), controller: TextEditingController(text: '${_slots[i]['key'] ?? ''}'), onChanged: (v) => _slots[i]['key'] = v.trim().toLowerCase())),
                          RoundIconButton(icon: LucideIcons.trash2, tooltip: t('docadmin.remove'), onPressed: () => setState(() => _slots.removeAt(i))),
                        ]),
                        const SizedBox(height: Tk.s2),
                        FlowField(label: t('docadmin.labelEn'), controller: TextEditingController(text: '${_slots[i]['nameEn'] ?? ''}'), onChanged: (v) => _slots[i]['nameEn'] = v),
                        const SizedBox(height: Tk.s2),
                        FlowField(label: t('docadmin.labelAr'), controller: TextEditingController(text: '${_slots[i]['nameAr'] ?? ''}'), rtlAware: true, onChanged: (v) => _slots[i]['nameAr'] = v),
                        Material(
                            type: MaterialType.transparency,
                            child: SwitchListTile(
                                contentPadding: EdgeInsets.zero,
                                title: Text(t('docadmin.slotRequired'), style: flowText(Tk.tSm)),
                                value: _slots[i]['required'] == true,
                                onChanged: (v) => setState(() => _slots[i]['required'] = v))),
                      ]),
                    ),
                  ),
                const SizedBox(height: Tk.s3),
                Align(
                    alignment: AlignmentDirectional.centerStart,
                    child: TextButton(
                        onPressed: _slots.length >= 20 ? null : () => setState(() => _slots.add({'key': 'slot_${_slots.length + 1}', 'nameEn': '', 'nameAr': '', 'required': true})),
                        child: Text(t('docadmin.addSlot')))),
              ])),
              const SizedBox(height: Tk.s3),
              FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(t('docadmin.fields'), style: flowText(Tk.tMd, w: FontWeight.w600)),
                if (_fields.isEmpty) Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text(t('docadmin.noFields'), style: flowText(Tk.tXs, color: Palette.muted, height: 1.5))),
                for (var i = 0; i < _fields.length; i++)
                  Padding(
                    padding: const EdgeInsets.only(top: Tk.s3),
                    child: Container(
                      padding: const EdgeInsets.all(Tk.s3),
                      decoration: BoxDecoration(border: Border.all(color: Palette.border), borderRadius: BorderRadius.circular(Tk.rMd)),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Row(children: [
                          Expanded(child: FlowField(label: t('docadmin.fieldKey'), controller: _fields[i].key, onChanged: (_) => setState(() {}))),
                          RoundIconButton(icon: LucideIcons.arrowUp, tooltip: t('docadmin.up'), onPressed: () => setState(() => _fields = _move(_fields, i, -1))),
                          RoundIconButton(icon: LucideIcons.arrowDown, tooltip: t('docadmin.down'), onPressed: () => setState(() => _fields = _move(_fields, i, 1))),
                          RoundIconButton(icon: LucideIcons.trash2, tooltip: t('docadmin.remove'), onPressed: () => setState(() => _fields.removeAt(i))),
                        ]),
                        const SizedBox(height: Tk.s2),
                        FlowField(label: t('docadmin.labelEn'), controller: _fields[i].en, onChanged: (_) => setState(() {})),
                        const SizedBox(height: Tk.s2),
                        FlowField(label: t('docadmin.labelAr'), controller: _fields[i].ar, rtlAware: true, onChanged: (_) => setState(() {})),
                        _dropdown(t('docadmin.fieldType'), _fields[i].type, [for (final x in _fieldTypes) (x, t('docadmin.type.$x'))], (v) => setState(() => _fields[i].type = v)),
                        Material(type: MaterialType.transparency, child: SwitchListTile(contentPadding: EdgeInsets.zero, title: Text(t('docadmin.required'), style: flowText(Tk.tSm)), value: _fields[i].required, onChanged: (v) => setState(() => _fields[i].required = v))),
                        if (_fields[i].type == 'select') FlowField(label: t('docadmin.options'), controller: _fields[i].options, onChanged: (_) => setState(() {})),
                      ]),
                    ),
                  ),
                const SizedBox(height: Tk.s3),
                Align(alignment: AlignmentDirectional.centerStart, child: TextButton(onPressed: _fields.length >= 30 ? null : () => setState(() => _fields.add(_F(const {}))), child: Text(t('docadmin.addField')))),
              ])),
              if (!_creating) ...[
                const SizedBox(height: Tk.s3),
                FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(t('pdfForm.title'), style: flowText(Tk.tMd, w: FontWeight.w600)),
                  Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text(t('pdfForm.hint'), style: flowText(Tk.tXs, color: Palette.muted, height: 1.5))),
                  const SizedBox(height: Tk.s3),
                  Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: FilledButton.tonal(
                          onPressed: _templateBusy ? null : _uploadTemplate,
                          child: Text(_templateBusy ? t('pdfForm.scanned').replaceAll('{count}', '…') : t('pdfForm.upload')))),
                  if (_templateFields.isNotEmpty) ...[
                    Padding(
                        padding: const EdgeInsets.only(top: Tk.s3),
                        child: Text(t('pdfForm.scanned').replaceAll('{count}', '${_templateFields.length}'), style: flowText(Tk.tSm, w: FontWeight.w600))),
                    if (_templateOcr)
                      Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text(t('pdfForm.ocrNote'), style: flowText(Tk.tXs, color: Palette.muted, height: 1.5))),
                    for (final f in _templateFields)
                      Padding(
                        padding: const EdgeInsets.only(top: Tk.s2),
                        child: Row(children: [
                          Icon(f['kind'] == 'signature' ? LucideIcons.penLine : LucideIcons.square, size: 16, color: Palette.muted),
                          const SizedBox(width: Tk.s2),
                          Expanded(child: Text('${f['label'] ?? f['key']}', style: flowText(Tk.tSm), maxLines: 1, overflow: TextOverflow.ellipsis)),
                          Text(t('pdfForm.kind.${f['kind']}'), style: flowText(Tk.tXs, color: Palette.muted)),
                          if (f['confidence'] is num)
                            Text(' · ${t('pdfForm.confidence').replaceAll('{percent}', '${((f['confidence'] as num) * 100).round()}')}',
                                style: flowText(Tk.tXs, color: Palette.muted)),
                        ]),
                      ),
                    Padding(padding: const EdgeInsets.only(top: Tk.s3), child: Text(t('pdfForm.confirmOnWeb'), style: flowText(Tk.tXs, color: Palette.muted, height: 1.5))),
                  ],
                ])),
              ],
              const SizedBox(height: Tk.s4),
              FilledButton(onPressed: _valid && !_saving ? _save : null, child: Text(t(_creating ? 'docadmin.create' : 'docadmin.save'))),
            ]),
    );
  }
}
