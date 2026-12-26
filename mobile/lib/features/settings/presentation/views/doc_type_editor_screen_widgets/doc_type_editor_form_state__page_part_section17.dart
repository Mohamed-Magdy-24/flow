part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts5Section17 on _DocTypeEditorFormState {
  Widget _docTypeEditorFormStatePagePartSection17(String Function(String) t) {
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (_creating)
            FlowField(
              label: t('docadmin.code'),
              controller: _code,
              hint: t('docadmin.codeHint'),
              onChanged: (_) => _updateState(() {}),
            ),
          FlowField(
            label: t('docadmin.nameEn'),
            controller: _nameEn,
            onChanged: (_) => _updateState(() {}),
          ),
          const SizedBox(height: Tk.s3),
          FlowField(
            label: t('docadmin.nameAr'),
            controller: _nameAr,
            rtlAware: true,
            onChanged: (_) => _updateState(() {}),
          ),
          _docTypeEditorFormStatePagePartSection16(t),
          _docTypeEditorFormStatePagePartSection13(t),
          _docTypeEditorFormStatePagePartSection14(t),
          _docTypeEditorFormStatePagePartSection15(t),
          // The web asks for this as a number between 0 and 20, so the phone asks the same way:
          // a slider with no visible value left the person unable to read what they had set.
          FlowField(
            label: t('docadmin.minAttachments'),
            controller: _minAttachmentsCtl,
            keyboard: TextInputType.number,
            textAlign: t.isAr ? TextAlign.right : TextAlign.left,
            onChanged: (v) => _updateState(
              () =>
                  _minAttachments = (int.tryParse(v.trim()) ?? 0).clamp(0, 20),
            ),
          ),
          Padding(
            padding: const EdgeInsets.only(top: Tk.s1),
            child: Text(
              t('docadmin.minAttachmentsHint'),
              style: flowText(Tk.tXs, color: Palette.muted, height: 1.4),
            ),
          ),
          _label(t('docadmin.creators'), t('docadmin.creatorsHint')),
          if (_creatorRoles.contains('standard_user'))
            Padding(
              padding: const EdgeInsets.only(top: Tk.s1),
              child: Text(
                t('docadmin.standardCreatorHint'),
                style: flowText(Tk.tXs, color: Palette.muted, height: 1.4),
              ),
            ),
          // The web lists the roles as a column of checkboxes, one per line, so the phone does
          // too: twelve chips wrapping into a staircase of different widths was hard to scan.
          // The web lays these out as a grid - three columns above 900px, two below - so at
          // phone width it is two columns, not the one-per-row column I had.
          _docTypeEditorFormStatePagePartSection4(t),
        ],
      ),
    );
  }
}
