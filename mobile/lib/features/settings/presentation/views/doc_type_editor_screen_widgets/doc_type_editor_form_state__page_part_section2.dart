part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts5Section2 on _DocTypeEditorFormState {
  Widget _docTypeEditorFormStatePagePartSection2(String Function(String) t) {
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            t('docadmin.slots'),
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
          Padding(
            padding: const EdgeInsets.only(top: Tk.s2),
            child: Text(
              t('docadmin.slotsHint'),
              style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
            ),
          ),
          if (_slots.isEmpty)
            Padding(
              padding: const EdgeInsets.only(top: Tk.s2),
              child: Text(
                t('docadmin.noSlots'),
                style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
              ),
            ),
          for (var i = 0; i < _slots.length; i++)
            _docTypeEditorFormStatePagePartSection1(i, t),
          const SizedBox(height: Tk.s3),
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: TextButton(
              onPressed: _slots.length >= 20
                  ? null
                  : () => _updateState(
                      () => _slots.add(
                        PayloadDto({
                          'key': 'slot_${_slots.length + 1}',
                          'nameEn': '',
                          'nameAr': '',
                          'required': true,
                        }),
                      ),
                    ),
              child: Text(t('docadmin.addSlot')),
            ),
          ),
        ],
      ),
    );
  }
}
