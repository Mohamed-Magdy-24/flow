import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/paper_permissions_dto.dart';

/// One person row, display-ready: locations and the rights summary
/// exactly as the web table words it.
class PaperPersonRowDto {
  const PaperPersonRowDto({
    required this.person,
    required this.factoriesLabel,
    required this.summaryLabel,
  });

  factory PaperPersonRowDto.fromPerson(
    PaperPersonDto person,
    PaperPermissionsOverviewDto overview,
    Strings strings,
  ) {
    String codeOf(String id) {
      for (final site in overview.sites) {
        if (site.id == id) return site.code;
      }
      return '?';
    }

    String kindLabel(PaperGrantDto grant) {
      final label = strings('paper.kind.${grant.permission}');
      return grant.counterpartSiteCode == null
          ? label
          : '$label→${grant.counterpartSiteCode}';
    }

    final codes = <String>{
      for (final grant in person.grants) codeOf(grant.siteId),
    };
    return PaperPersonRowDto(
      person: person,
      factoriesLabel: person.siteIds.isEmpty
          ? '—'
          : person.siteIds.map(codeOf).join(' · '),
      summaryLabel: person.grants.isEmpty
          ? strings('paper.none')
          : [
              for (final code in codes)
                '$code: ${person.grants.where((g) => codeOf(g.siteId) == code).map(kindLabel).join(', ')}',
            ].join(' · '),
    );
  }

  final PaperPersonDto person;
  final String factoriesLabel;
  final String summaryLabel;
}

/// One tickable right in the editor, display-ready.
class PaperGrantOptionDto {
  const PaperGrantOptionDto({
    required this.grant,
    required this.label,
    required this.checked,
  });

  final PaperGrantDto grant;
  final String label;
  final bool checked;
}

/// One location's group in the editor: its own kinds, then each route
/// kind's destinations, as the web dialog groups them.
class PaperEditorGroupDto {
  const PaperEditorGroupDto({
    required this.title,
    required this.siteOptions,
    required this.routeGroups,
  });

  final String title;
  final List<PaperGrantOptionDto> siteOptions;
  final List<({String label, List<PaperGrantOptionDto> options})> routeGroups;
}

/// The editor for one person, display-ready against the ticked set.
class PaperEditorViewDto {
  const PaperEditorViewDto({required this.title, required this.groups});

  factory PaperEditorViewDto.fromDraft({
    required PaperPersonDto person,
    required PaperPermissionsOverviewDto overview,
    required Set<String> tickedKeys,
    required Strings strings,
  }) {
    PaperGrantOptionDto option(
      String permission,
      PaperSiteDto site,
      PaperSiteDto? counterpart,
      String label,
    ) {
      final grant = PaperGrantDto(
        permission: permission,
        siteId: site.id,
        counterpartSiteId: counterpart?.id,
      );
      return PaperGrantOptionDto(
        grant: grant,
        label: label,
        checked: tickedKeys.contains(grant.key),
      );
    }

    final factories = [
      for (final site in overview.sites)
        if (person.siteIds.contains(site.id)) site,
    ];
    return PaperEditorViewDto(
      title: strings('paper.editFor').replaceAll('{name}', person.fullName),
      groups: [
        for (final site in factories)
          PaperEditorGroupDto(
            title: '${site.code} · ${site.nameFor(strings.isAr)}',
            siteOptions: [
              for (final kind in overview.kinds.where((k) => !k.isRoute))
                option(
                  kind.code,
                  site,
                  null,
                  strings('paper.kind.${kind.code}'),
                ),
            ],
            routeGroups: [
              for (final kind in overview.kinds.where((k) => k.isRoute))
                if (factories.any((other) => other.id != site.id))
                  (
                    label: strings('paper.sendFrom')
                        .replaceAll('{code}', site.code),
                    options: [
                      for (final other in factories)
                        if (other.id != site.id)
                          option(kind.code, site, other, other.code),
                    ],
                  ),
            ],
          ),
      ],
    );
  }

  final String title;
  final List<PaperEditorGroupDto> groups;

  bool get hasFactories => groups.isNotEmpty;
}
