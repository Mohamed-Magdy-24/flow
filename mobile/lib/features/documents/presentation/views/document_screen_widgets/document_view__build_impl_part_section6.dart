part of '../document_screen.dart';

extension _DocumentViewParts5Section6 on _DocumentView {
  PreferredSizeWidget _documentViewBuildImplPartSection6(
    BuildContext context,
    String Function(String) t,
  ) {
    return FlowTopBar(
      leading: RoundIconButton(
        icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
        tooltip: 'Back',
        onPressed: () => Navigator.of(context).maybePop(),
      ),
      actions: [
        LangPill(
          label: t('language'),
          onPressed: context.read<LocaleCubit>().toggle,
        ),
      ],
    );
  }
}
