part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts5Section14 on _DocTypeEditorFormState {
  Widget _docTypeEditorFormStatePagePartSection14(Strings t) {
    return Material(
      type: MaterialType.transparency,
      child: SwitchListTile(
        contentPadding: EdgeInsets.zero,
        title: Text(t('docadmin.requiresSignature'), style: flowText(Tk.tSm)),
        value: _requiresSignature,
        onChanged: (v) => _updateState(() => _requiresSignature = v),
      ),
    );
  }
}
