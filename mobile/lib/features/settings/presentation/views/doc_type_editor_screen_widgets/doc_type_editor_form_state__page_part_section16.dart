part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts5Section16 on _DocTypeEditorFormState {
  Widget _docTypeEditorFormStatePagePartSection16(String Function(String) t) {
    return Material(
      type: MaterialType.transparency,
      child: SwitchListTile(
        contentPadding: EdgeInsets.zero,
        title: Text(t('docadmin.enabled'), style: flowText(Tk.tSm)),
        value: _enabled,
        onChanged: (v) => _updateState(() => _enabled = v),
      ),
    );
  }
}
