part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts5Section7 on _DocTypeEditorFormState {
  Widget _docTypeEditorFormStatePagePartSection7(String Function(String) t, dynamic i) {
    return Row(
      children: [
        Text(
          t('docadmin.stage').replaceAll('{n}', '${i + 1}'),
          style: flowText(Tk.tSm, w: FontWeight.w600),
        ),
        const Spacer(),
        RoundIconButton(
          icon: LucideIcons.arrowUp,
          tooltip: t('docadmin.up'),
          onPressed: () => _updateState(() => _steps = _move(_steps, i, -1)),
        ),
        RoundIconButton(
          icon: LucideIcons.arrowDown,
          tooltip: t('docadmin.down'),
          onPressed: () => _updateState(() => _steps = _move(_steps, i, 1)),
        ),
        RoundIconButton(
          icon: LucideIcons.trash2,
          tooltip: t('docadmin.remove'),
          onPressed: _steps.length == 1
              ? () {}
              : () => _updateState(() => _steps.removeAt(i)),
        ),
      ],
    );
  }
}
