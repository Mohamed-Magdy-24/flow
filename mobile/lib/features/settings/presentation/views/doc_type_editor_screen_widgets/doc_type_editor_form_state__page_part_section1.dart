part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts5Section1 on _DocTypeEditorFormState {
  Widget _docTypeEditorFormStatePagePartSection1(dynamic i, String Function(String) t) {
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
            Row(
              children: [
                Expanded(
                  child: FlowField(
                    label: t('docadmin.slotKey'),
                    controller: TextEditingController(
                      text: '${_slots[i]['key'] ?? ''}',
                    ),
                    onChanged: (v) => _slots[i]['key'] = v.trim().toLowerCase(),
                  ),
                ),
                RoundIconButton(
                  icon: LucideIcons.trash2,
                  tooltip: t('docadmin.remove'),
                  onPressed: () => _updateState(() => _slots.removeAt(i)),
                ),
              ],
            ),
            const SizedBox(height: Tk.s2),
            FlowField(
              label: t('docadmin.labelEn'),
              controller: TextEditingController(
                text: '${_slots[i]['nameEn'] ?? ''}',
              ),
              onChanged: (v) => _slots[i]['nameEn'] = v,
            ),
            const SizedBox(height: Tk.s2),
            FlowField(
              label: t('docadmin.labelAr'),
              controller: TextEditingController(
                text: '${_slots[i]['nameAr'] ?? ''}',
              ),
              rtlAware: true,
              onChanged: (v) => _slots[i]['nameAr'] = v,
            ),
            Material(
              type: MaterialType.transparency,
              child: SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(
                  t('docadmin.slotRequired'),
                  style: flowText(Tk.tSm),
                ),
                value: _slots[i]['required'] == true,
                onChanged: (v) => _updateState(() => _slots[i]['required'] = v),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
