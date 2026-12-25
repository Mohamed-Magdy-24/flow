part of '../settings_screens.dart';

PreferredSizeWidget _backBar(Strings t, BuildContext context) => FlowTopBar(
  leading: RoundIconButton(
    icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
    tooltip: t('back'),
    onPressed: () => Navigator.of(context).pop(),
  ),
);
