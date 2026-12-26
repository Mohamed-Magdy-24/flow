part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts5Section6 on _DocTypeEditorFormState {
  Widget _docTypeEditorFormStatePagePartSection6(String Function(String) t) {
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(t('pdfForm.title'), style: flowText(Tk.tMd, w: FontWeight.w600)),
          Padding(
            padding: const EdgeInsets.only(top: Tk.s2),
            child: Text(
              t('pdfForm.hint'),
              style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
            ),
          ),
          const SizedBox(height: Tk.s3),
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: FilledButton.tonal(
              onPressed: _templateBusy ? null : _uploadTemplate,
              child: Text(
                _templateBusy
                    ? t('pdfForm.scanned').replaceAll('{count}', '…')
                    : t('pdfForm.upload'),
              ),
            ),
          ),
          if (_templateFields.isNotEmpty) ...[
            Padding(
              padding: const EdgeInsets.only(top: Tk.s3),
              child: Text(
                t('pdfForm.scanned')
                    .replaceAll('{count}', '${_templateFields.length}'),
                style: flowText(Tk.tSm, w: FontWeight.w600),
              ),
            ),
            if (_templateOcr)
              Padding(
                padding: const EdgeInsets.only(top: Tk.s2),
                child: Text(
                  t('pdfForm.ocrNote'),
                  style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
                ),
              ),
            for (final f in _templateFields)
              _docTypeEditorFormStatePagePartSection5(f, t),
            Padding(
              padding: const EdgeInsets.only(top: Tk.s3),
              child: Text(
                t('pdfForm.confirmOnWeb'),
                style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
