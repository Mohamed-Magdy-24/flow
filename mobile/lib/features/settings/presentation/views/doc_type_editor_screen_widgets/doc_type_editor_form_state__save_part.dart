// The State mounted guard lives in the State class (_isMounted); the analyzer cannot see it from this extension part.
// ignore_for_file: use_build_context_synchronously
part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts3 on _DocTypeEditorFormState {
  Future<void> _save() async {
    _updateState(() => _saving = true);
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
          if (x is Map)
            {'code': x.value('code'), 'nameEn': x.value('nameEn'), 'nameAr': x.value('nameAr')},
      ],
      'fields': [
        for (final f in _fields)
          {
            'key': f.key.text.trim(),
            'type': f.type,
            'required': f.required,
            'labelKey': f.labelKey.isEmpty
                ? 'custom.${f.key.text.trim()}'
                : f.labelKey,
            'labelEn': f.en.text.trim(),
            'labelAr': f.ar.text.trim(),
            if (f.type == 'select')
              'options': f.options.text
                  .split(',')
                  .map((x) => x.trim())
                  .where((x) => x.isNotEmpty)
                  .toList(),
            if (f.maxLength != null) 'maxLength': f.maxLength,
          },
      ],
      'steps': [
        for (final s in _steps)
          {
            'roleCode': !s.hasValue('assigneeUserId') ? s.value('roleCode') : null,
            'assigneeUserId': s.value('assigneeUserId'),
            'resolver': !s.hasValue('assigneeUserId')
                ? _DocTypeEditorFormState._resolver('${s.value('roleCode')}')
                : 'fixed_role',
            'actionKind': s.value('actionKind'),
            'returnTo': s.value('returnTo') ?? 'creator',
            'requiresSignature': s.boolean('requiresSignature') == true,
          },
      ],
    };
    final ok = await context.read<DocTypeEditorCubit>().save(
      PayloadDto.fromDynamic(body),
      code: _code.text.trim(),
    );
    if (!_isMounted) return;
    if (ok) {
      context.safePop<Object?>(true);
    } else {
      _updateState(() => _saving = false);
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

  Widget _label(String s, [String? hint]) => Padding(
    padding: const EdgeInsets.only(top: Tk.s3, bottom: Tk.s2),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          s,
          style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
        ),
        if (hint != null)
          Text(
            hint,
            style: flowText(Tk.tXs, color: Palette.subtle, height: 1.4),
          ),
      ],
    ),
  );
}
