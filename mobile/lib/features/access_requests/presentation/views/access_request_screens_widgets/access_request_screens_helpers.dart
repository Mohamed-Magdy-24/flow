part of '../access_request_screens.dart';

String _typeLabel(Strings t, AccessOptions? o, String code) {
  final d = o?.types.firstWhere(
    (x) => x.value('code') == code,
    orElse: () => const PayloadDto.empty(),
  );
  return t('type.$code') != 'type.$code'
      ? t('type.$code')
      : '${d?[t.isAr ? 'nameAr' : 'nameEn'] ?? code}';
}

String _siteLabel(AccessOptions? o, String id) =>
    '${o?.sites.firstWhere((s) => s.value('id') == id, orElse: () => PayloadDto({'code': '?'}))['code'] ?? '?'}';

Widget _badges(Strings t, List<String> labels) => labels.isEmpty
    ? Text('-', style: flowText(Tk.tXs, color: Palette.muted))
    : Wrap(
        spacing: Tk.s1,
        runSpacing: Tk.s1,
        children: [for (final l in labels) FlowBadge(l)],
      );

List<String> _askedLabels(Strings t, AccessOptions? o, PayloadDto r) => [
  for (final x in (r.value('roleCodes') as List? ?? const [])) t('roles.$x'),
  for (final x in (r.value('typeCodes') as List? ?? const [])) _typeLabel(t, o, '$x'),
  for (final x in (r.value('siteIds') as List? ?? const [])) _siteLabel(o, '$x'),
  for (final x in (r.value('capabilityKeys') as List? ?? const []))
    t('capabilities.name.$x'),
];
