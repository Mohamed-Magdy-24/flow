import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_request.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';

/// One pickable choice: the value sent and the label shown.
class AccessOptionItemDto {
  const AccessOptionItemDto({required this.key, required this.label});

  final String key;
  final String label;
}

/// The grant options worded for display, and the label lookups every
/// access-request surface shares: type names fall back to the server's own
/// name, locations to their code.
class AccessOptionsViewDto {
  const AccessOptionsViewDto({required this.options, required this.strings});

  final AccessOptions? options;
  final Strings strings;

  String typeLabel(String code) {
    AccessTypeOption? type;
    for (final candidate in options?.types ?? const <AccessTypeOption>[]) {
      if (candidate.code == code) {
        type = candidate;
        break;
      }
    }
    return strings('type.$code') != 'type.$code'
        ? strings('type.$code')
        : '${(strings.isAr ? type?.nameAr : type?.nameEn) ?? code}';
  }

  String siteLabel(String id) {
    for (final site in options?.sites ?? const <SiteDto>[]) {
      if (site.id == id) return site.code ?? '?';
    }
    return '?';
  }

  String siteItemLabel(SiteDto site) =>
      '${site.code} · ${strings.isAr ? site.nameAr : site.nameEn}';

  /// Everything one request asked for, as badge labels.
  List<String> askedLabels(AccessRequest request) => [
    for (final x in request.roleCodes) strings('roles.$x'),
    for (final x in request.typeCodes) typeLabel(x),
    for (final x in request.siteIds) siteLabel(x),
    for (final x in request.capabilityKeys) strings('capabilities.name.$x'),
  ];

  /// What the requester already holds, as badge labels.
  List<String> currentLabels(AccessRequester requester) => [
    for (final x in requester.roleCodes) strings('roles.$x'),
    for (final x in requester.typeCodes) typeLabel(x),
  ];

  List<AccessOptionItemDto> get roleItems => [
    for (final r in options?.roles ?? const <String>[])
      AccessOptionItemDto(key: r, label: strings('roles.$r')),
  ];

  List<AccessOptionItemDto> get typeItems => [
    for (final x in options?.types ?? const <AccessTypeOption>[])
      AccessOptionItemDto(key: '${x.code}', label: typeLabel('${x.code}')),
  ];

  List<AccessOptionItemDto> get siteItems => [
    for (final s in options?.sites ?? const <SiteDto>[])
      AccessOptionItemDto(key: s.id, label: siteItemLabel(s)),
  ];

  List<AccessOptionItemDto> get capabilityItems => [
    for (final c in options?.capabilities ?? const <AccessCapabilityOption>[])
      AccessOptionItemDto(
        key: '${c.key}',
        label: strings('capabilities.name.${c.key}'),
      ),
  ];
}

/// The request form's choices: everything on offer except what the person
/// already holds.
class AskFormViewDto {
  const AskFormViewDto({
    required this.roleItems,
    required this.typeItems,
    required this.siteItems,
    required this.capabilityItems,
  });

  factory AskFormViewDto.fromOptions(
    AccessOptions options, {
    required MeAccount me,
    required Strings strings,
  }) {
    final view = AccessOptionsViewDto(options: options, strings: strings);
    final myRoles = me.roles;
    final myTypes = me.typeCodes;
    final mySites = {for (final site in me.sites) site.id};
    return AskFormViewDto(
      roleItems: [
        for (final item in view.roleItems)
          if (!myRoles.contains(item.key)) item,
      ],
      typeItems: [
        for (final item in view.typeItems)
          if (!myTypes.contains(item.key)) item,
      ],
      siteItems: [
        for (final item in view.siteItems)
          if (!mySites.contains(item.key)) item,
      ],
      capabilityItems: view.capabilityItems,
    );
  }

  final List<AccessOptionItemDto> roleItems;
  final List<AccessOptionItemDto> typeItems;
  final List<AccessOptionItemDto> siteItems;
  final List<AccessOptionItemDto> capabilityItems;
}

/// The edit-and-approve choices. Roles and capabilities only appear for an
/// approver who may grant them, and capabilities only when the request
/// actually asked for some.
class EditGrantViewDto {
  const EditGrantViewDto({
    required this.showRoles,
    required this.showCapabilities,
    required this.roleItems,
    required this.typeItems,
    required this.siteItems,
    required this.capabilityItems,
  });

  factory EditGrantViewDto.fromRequest(
    AccessRequest request, {
    required AccessOptions options,
    required bool canRoles,
    required Strings strings,
  }) {
    final view = AccessOptionsViewDto(options: options, strings: strings);
    final askedCaps = request.capabilityKeys;
    return EditGrantViewDto(
      showRoles: canRoles,
      showCapabilities: canRoles && askedCaps.isNotEmpty,
      roleItems: view.roleItems,
      typeItems: view.typeItems,
      siteItems: view.siteItems,
      capabilityItems: [
        for (final c in askedCaps)
          AccessOptionItemDto(key: c, label: strings('capabilities.name.$c')),
      ],
    );
  }

  final bool showRoles;
  final bool showCapabilities;
  final List<AccessOptionItemDto> roleItems;
  final List<AccessOptionItemDto> typeItems;
  final List<AccessOptionItemDto> siteItems;
  final List<AccessOptionItemDto> capabilityItems;
}
