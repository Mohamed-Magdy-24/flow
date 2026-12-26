part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts5Section3 on _DocTypeEditorFormState {
  Widget _docTypeEditorFormStatePagePartSection3(String Function(String) t) {
    return LayoutBuilder(
      builder: (context, box) {
        final addStage = TextButton(
          onPressed: _steps.length >= 15
              ? null
              : () => _updateState(
                  () => _steps.add(
                    PayloadDto({
                      'roleCode': 'accounts_manager',
                      'actionKind': 'approve',
                      'returnTo': 'creator',
                      'requiresSignature': false,
                    }),
                  ),
                ),
          child: Text(t('docadmin.addStage')),
        );
        final terminal = _dropdown(t('docadmin.terminal'), _terminal, [
          ('APPROVED', t('docadmin.terminalApproved')),
          ('AT_PURCHASING', t('docadmin.terminalPurchasing')),
        ], (v) => _updateState(() => _terminal = v));
        // Stacked when narrow so the dropdown keeps a usable width.
        if (box.maxWidth < 420) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [addStage, terminal],
          );
        }
        return Row(
          children: [
            addStage,
            const SizedBox(width: Tk.s3),
            Expanded(child: terminal),
          ],
        );
      },
    );
  }
}
