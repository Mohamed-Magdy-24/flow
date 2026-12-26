part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts5Section9 on _DocTypeEditorFormState {
  Widget _docTypeEditorFormStatePagePartSection9(String Function(String) t, dynamic i) {
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s3),
      child: Container(
        padding: const EdgeInsets.all(Tk.s3),
        decoration: BoxDecoration(
          border: Border.all(color: Palette.border),
          borderRadius: BorderRadius.circular(Tk.rMd),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _docTypeEditorFormStatePagePartSection8(t, i),
            const SizedBox(height: Tk.s2),
            FlowField(
              label: t('docadmin.labelEn'),
              controller: _fields[i].en,
              onChanged: (_) => _updateState(() {}),
            ),
            const SizedBox(height: Tk.s2),
            FlowField(
              label: t('docadmin.labelAr'),
              controller: _fields[i].ar,
              rtlAware: true,
              onChanged: (_) => _updateState(() {}),
            ),
            _dropdown(t('docadmin.fieldType'), _fields[i].type, [
              for (final x in _DocTypeEditorFormState._fieldTypes)
                (x, t('docadmin.type.$x')),
            ], (v) => _updateState(() => _fields[i].type = v)),
            Material(
              type: MaterialType.transparency,
              child: SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(t('docadmin.required'), style: flowText(Tk.tSm)),
                value: _fields[i].required,
                onChanged: (v) => _updateState(() => _fields[i].required = v),
              ),
            ),
            if (_fields[i].type == 'select')
              FlowField(
                label: t('docadmin.options'),
                controller: _fields[i].options,
                onChanged: (_) => _updateState(() {}),
              ),
          ],
        ),
      ),
    );
  }
}
