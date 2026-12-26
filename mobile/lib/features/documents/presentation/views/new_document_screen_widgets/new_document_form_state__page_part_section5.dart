part of '../new_document_screen.dart';

extension _NewDocumentFormStateParts4Section5 on _NewDocumentFormState {
  Widget _newDocumentFormStatePagePartSection5(NewDocumentState state, Strings t) {
    return Row(
      children: [
        Expanded(
          child: OutlinedButton(
            onPressed: state.busy ? null : () => _save(false),
            child: Text(t('saveDraft')),
          ),
        ),
        const SizedBox(width: Tk.s3),
        Expanded(
          child: FilledButton(
            onPressed: state.busy ? null : () => _save(true),
            child: Text(t('saveAndSubmit')),
          ),
        ),
      ],
    );
  }
}
