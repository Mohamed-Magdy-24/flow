part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts5Section15 on _DocTypeEditorFormState {
  Widget _docTypeEditorFormStatePagePartSection15(String Function(String) t) {
    return Material(
      type: MaterialType.transparency,
      child: SwitchListTile(
        contentPadding: EdgeInsets.zero,
        title: Text(t('docadmin.allowSelfPayment'), style: flowText(Tk.tSm)),
        value: _allowSelfPayment,
        onChanged: (v) => _updateState(() => _allowSelfPayment = v),
      ),
    );
  }
}
