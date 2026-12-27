part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts5Section5 on _DocTypeEditorFormState {
  Widget _docTypeEditorFormStatePagePartSection5(dynamic f, Strings t) {
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s2),
      child: Row(
        children: [
          Icon(
            f.value('kind') == 'signature' ? LucideIcons.penLine : LucideIcons.square,
            size: 16,
            color: Palette.muted,
          ),
          const SizedBox(width: Tk.s2),
          Expanded(
            child: Text(
              '${f.value('label') ?? f.value('key')}',
              style: flowText(Tk.tSm),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
          Text(
            t('pdfForm.kind.${f.value('kind')}'),
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
          if (f.value('confidence') is num)
            Text(
              ' · ${t('pdfForm.confidence').replaceAll('{percent}', '${((f.number('confidence')!) * 100).round()}')}',
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
        ],
      ),
    );
  }
}
