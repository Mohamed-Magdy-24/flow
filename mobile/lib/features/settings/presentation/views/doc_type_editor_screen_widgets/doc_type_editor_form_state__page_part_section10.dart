part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts5Section10 on _DocTypeEditorFormState {
  Widget _docTypeEditorFormStatePagePartSection10(String Function(String) t) {
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            t('docadmin.fields'),
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
          if (_fields.isEmpty)
            Padding(
              padding: const EdgeInsets.only(top: Tk.s2),
              child: Text(
                t('docadmin.noFields'),
                style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
              ),
            ),
          for (var i = 0; i < _fields.length; i++)
            _docTypeEditorFormStatePagePartSection9(t, i),
          const SizedBox(height: Tk.s3),
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: TextButton(
              onPressed: _fields.length >= 30
                  ? null
                  : () => _updateState(
                      () => _fields.add(_F(const PayloadDto.empty())),
                    ),
              child: Text(t('docadmin.addField')),
            ),
          ),
        ],
      ),
    );
  }
}
