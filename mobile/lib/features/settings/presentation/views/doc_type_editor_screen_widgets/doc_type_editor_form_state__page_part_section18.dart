part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts5Section18 on _DocTypeEditorFormState {
  Widget _docTypeEditorFormStatePagePartSection18(String Function(String) t) {
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s2),
      child: Text(
        t('docadmin.newCycleNote').replaceAll('{count}', '$_inFlight'),
        style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
      ),
    );
  }
}
