part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts5Section13 on _DocTypeEditorFormState {
  Widget _docTypeEditorFormStatePagePartSection13(String Function(String) t) {
    return Material(
      type: MaterialType.transparency,
      child: SwitchListTile(
        contentPadding: EdgeInsets.zero,
        title: Text(t('docadmin.amountRequired'), style: flowText(Tk.tSm)),
        value: _amountRequired,
        onChanged: (v) => _updateState(() => _amountRequired = v),
      ),
    );
  }
}
