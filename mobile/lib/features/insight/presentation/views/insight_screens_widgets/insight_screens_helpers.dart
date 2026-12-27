part of '../insight_screens.dart';

PreferredSizeWidget _bar(Strings t, BuildContext context) => FlowTopBar(
  leading: RoundIconButton(
    icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
    tooltip: t('back'),
    onPressed: () => context.safePop<Object?>(),
  ),
);

/// Money, grouped and isolated so a figure keeps its own direction inside an Arabic line.
String _money(Strings t, Object? value, String currency) =>
    Strings.ltr(formatMoney(value, currency));

String _count(Strings t, Object? value) =>
    '${value is num ? value : num.tryParse('${value ?? ''}') ?? 0}';

/// A row's name in the reader's language. The budget lines name their department and type with a
/// prefix; the dashboard's by-department rows carry a plain name pair.
String _name(Strings t, PayloadDto row, String prefix) {
  String pick(String a, String b) =>
      t.isAr ? (a.isEmpty ? b : a) : (b.isEmpty ? a : b);
  final prefixed = pick(
    '${row['${prefix}NameAr'] ?? ''}'.trim(),
    '${row['${prefix}NameEn'] ?? ''}'.trim(),
  );
  if (prefixed.isNotEmpty) return prefixed;
  return pick('${row.value('nameAr') ?? ''}'.trim(), '${row.value('nameEn') ?? ''}'.trim());
}
