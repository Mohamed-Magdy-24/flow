part of '../document_screen.dart';

extension _DocumentViewParts5Section5 on _DocumentView {
  Widget _documentViewBuildImplPartSection5(
    BuildContext context,
    dynamic doc,
    String Function(String) t,
  ) {
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s4),
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(Tk.rMd),
          boxShadow: Palette.shadowPill,
        ),
        child: FilledButton.icon(
          onPressed: () => _approve(context, doc),
          icon: const Icon(LucideIcons.check, size: 16),
          label: Text(t('approve')),
        ),
      ),
    );
  }
}
