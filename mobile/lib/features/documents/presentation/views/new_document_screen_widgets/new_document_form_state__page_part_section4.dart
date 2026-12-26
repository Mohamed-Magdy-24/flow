part of '../new_document_screen.dart';

extension _NewDocumentFormStateParts4Section4 on _NewDocumentFormState {
  Widget _newDocumentFormStatePagePartSection4(String Function(String) t) {
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s4),
      child: Row(
        children: [
          Icon(LucideIcons.check, size: 14, color: Palette.muted),
          const SizedBox(width: Tk.s2),
          Text(t('saved'), style: flowText(Tk.tXs, color: Palette.muted)),
        ],
      ),
    );
  }
}
