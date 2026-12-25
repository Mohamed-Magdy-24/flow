part of '../access_request_screens.dart';

String _typeLabel(Strings t, AccessOptions? o, String code) {
  final d = o?.types.firstWhere(
    (x) => x['code'] == code,
    orElse: () => const {},
  );
  return t('type.$code') != 'type.$code'
      ? t('type.$code')
      : '${d?[t.isAr ? 'nameAr' : 'nameEn'] ?? code}';
}

String _siteLabel(AccessOptions? o, String id) =>
    '${o?.sites.firstWhere((s) => s['id'] == id, orElse: () => const {'code': '?'})['code'] ?? '?'}';

Widget _badges(Strings t, List<String> labels) => labels.isEmpty
    ? Text('-', style: flowText(Tk.tXs, color: Palette.muted))
    : Wrap(
        spacing: Tk.s1,
        runSpacing: Tk.s1,
        children: [for (final l in labels) FlowBadge(l)],
      );

List<String> _askedLabels(
  Strings t,
  AccessOptions? o,
  Map<String, dynamic> r,
) => [
  for (final x in (r['roleCodes'] as List? ?? const [])) t('roles.$x'),
  for (final x in (r['typeCodes'] as List? ?? const [])) _typeLabel(t, o, '$x'),
  for (final x in (r['siteIds'] as List? ?? const [])) _siteLabel(o, '$x'),
  for (final x in (r['capabilityKeys'] as List? ?? const []))
    t('capabilities.name.$x'),
];
