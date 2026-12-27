part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts1 on _DocTypeEditorFormState {
  Strings get t => context.read<LocaleCubit>().state;
  bool get _creating => widget.typeId == null;

  /// Fills the form from the definition the cubit loaded (once).
  void _apply(DocTypeEditorData data) {
    _roles = data.roles;
    _people = data.people;
    final d = data.definition;
    if (d == null) return;
    _code.text = '${d.value('code')}';
    _nameEn.text = '${d.value('nameEn')}';
    _nameAr.text = '${d.value('nameAr')}';
    _enabled = d.value('enabled') != false;
    _amountRequired =
        PayloadDto.fromDynamic(d.value('formSchema'))['amountRequired'] == true;
    _minAttachments = (d.number('minAttachments'))?.toInt() ?? 0;
    _minAttachmentsCtl.text = '$_minAttachments';
    _terminal = '${d.value('terminalState') ?? 'APPROVED'}';
    _creatorRoles
      ..clear()
      ..addAll(((d.value('creatorRoles') as List?) ?? const []).cast<String>());
    _requiresSignature = d.boolean('requiresSignature') == true;
    _allowSelfPayment = d.boolean('allowSelfPayment') == true;
    _approvalFields =
        ((d.value('approvalFields') as List?) ??
                const ['amount', 'currency', 'summary'])
            .cast<String>();
    _statuses = (d.value('statuses') as List?) ?? const [];
    _signaturePlacements = (d.value('signaturePlacements') as List?) ?? const [];
    _slots = [
      for (final x in (d.value('attachmentSlots') as List? ?? const []))
        PayloadDto.fromDynamic(x as Map),
    ];
    _steps = [
      for (final raw in (d.value('steps') as List? ?? const []))
        PayloadDto({
          'roleCode': (raw as Map)['roleCode'],
          'assigneeUserId': raw.value('assigneeUserId'),
          'assigneeName': raw.value('assigneeName'),
          'resolver': raw.value('resolver') ?? 'fixed_role',
          'actionKind': '${raw.value('actionKind')}',
          'returnTo': '${raw.value('returnTo') ?? 'creator'}',
          'requiresSignature': PayloadDto.fromJson(raw).boolean('requiresSignature') == true,
        }),
    ];
    _fields = [
      for (final f
          in (((d.value('formSchema') as Map?)?['fields'] as List?) ?? const []))
        _F(PayloadDto.fromDynamic((f as Map).cast<String, dynamic>())),
    ];
    _inFlight = (d.number('inFlight'))?.toInt() ?? 0;
  }

  bool get _fieldsValid {
    final keys = _fields.map((f) => f.key.text.trim()).toList();
    return _fields.every(
          (f) =>
              RegExp(r'^[a-z][a-zA-Z0-9]*$').hasMatch(f.key.text.trim()) &&
              f.en.text.trim().isNotEmpty &&
              f.ar.text.trim().isNotEmpty &&
              (f.type != 'select' ||
                  f.options.text
                      .split(',')
                      .where((x) => x.trim().isNotEmpty)
                      .isNotEmpty),
        ) &&
        keys.toSet().length == keys.length;
  }

  bool get _valid =>
      (!_creating || RegExp(r'^[A-Z]{2,6}$').hasMatch(_code.text.trim())) &&
      _nameEn.text.trim().length >= 2 &&
      _nameAr.text.trim().length >= 2 &&
      _steps.isNotEmpty &&
      _creatorRoles.isNotEmpty &&
      _fieldsValid;
}
