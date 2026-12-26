part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts5Section8 on _DocTypeEditorFormState {
  Widget _docTypeEditorFormStatePagePartSection8(String Function(String) t, dynamic i) {
    return Row(
      children: [
        Expanded(
          child: FlowField(
            label: t('docadmin.fieldKey'),
            controller: _fields[i].key,
            onChanged: (_) => _updateState(() {}),
          ),
        ),
        RoundIconButton(
          icon: LucideIcons.arrowUp,
          tooltip: t('docadmin.up'),
          onPressed: () => _updateState(() => _fields = _move(_fields, i, -1)),
        ),
        RoundIconButton(
          icon: LucideIcons.arrowDown,
          tooltip: t('docadmin.down'),
          onPressed: () => _updateState(() => _fields = _move(_fields, i, 1)),
        ),
        RoundIconButton(
          icon: LucideIcons.trash2,
          tooltip: t('docadmin.remove'),
          onPressed: () => _updateState(() => _fields.removeAt(i)),
        ),
      ],
    );
  }
}
