part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts5Section12 on _DocTypeEditorFormState {
  Widget _docTypeEditorFormStatePagePartSection12(String Function(String) t, dynamic i) {
    return Material(
      type: MaterialType.transparency,
      child: SwitchListTile(
        contentPadding: EdgeInsets.zero,
        title: Text(t('docadmin.stageSignature'), style: flowText(Tk.tSm)),
        value: _steps[i]['requiresSignature'] == true,
        onChanged: (v) =>
            _updateState(() => _steps[i]['requiresSignature'] = v),
      ),
    );
  }
}
