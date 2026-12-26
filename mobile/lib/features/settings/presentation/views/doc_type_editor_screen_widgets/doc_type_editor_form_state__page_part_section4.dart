part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts5Section4 on _DocTypeEditorFormState {
  Widget _docTypeEditorFormStatePagePartSection4(String Function(String) t) {
    return LayoutBuilder(
      builder: (context, box) {
        // One column on a foldable, two on a phone, three on a tablet.
        final cols = (box.maxWidth / 220).floor().clamp(1, 3);
        final columnWidth = (box.maxWidth - Tk.s2 * (cols - 1)) / cols;
        return Wrap(
          spacing: Tk.s2,
          children: [
            for (final r in _roles)
              SizedBox(
                width: columnWidth,
                child: Material(
                  type: MaterialType.transparency,
                  child: CheckboxListTile(
                    contentPadding: EdgeInsets.zero,
                    dense: true,
                    // The tick sits against the row's right edge, as it does on the web;
                    // in RTL that is the leading edge, so this stays `leading`.
                    controlAffinity: ListTileControlAffinity.leading,
                    title: Text(
                      t('roles.$r'),
                      style: flowText(Tk.tSm),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    value: _creatorRoles.contains(r),
                    onChanged: (v) => _updateState(
                      () => v == true
                          ? _creatorRoles.add(r)
                          : _creatorRoles.remove(r),
                    ),
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}
