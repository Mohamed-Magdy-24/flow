import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';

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
    final type = options?.types.firstWhere(
      (x) => x.value('code') == code,
      orElse: () => const PayloadDto.empty(),
    );
    return strings('type.$code') != 'type.$code'
        ? strings('type.$code')
        : '${type?[strings.isAr ? 'nameAr' : 'nameEn'] ?? code}';
  }

  String siteLabel(String id) =>
      '${options?.sites.firstWhere((s) => s.value('id') == id, orElse: () => PayloadDto({'code': '?'})).value('code') ?? '?'}';

  String siteItemLabel(PayloadDto site) =>
      '${site.value('code')} · ${strings.isAr ? site.value('nameAr') : site.value('nameEn')}';

  /// Everything one request asked for, as badge labels.
  List<String> askedLabels(PayloadDto request) => [
    for (final x in request.strings('roleCodes')) strings('roles.$x'),
    for (final x in request.strings('typeCodes')) typeLabel(x),
    for (final x in request.strings('siteIds')) siteLabel(x),
    for (final x in request.strings('capabilityKeys'))
      strings('capabilities.name.$x'),
  ];

  /// What the requester already holds, as badge labels.
  List<String> currentLabels(PayloadDto requester) => [
    for (final x in requester.strings('roleCodes')) strings('roles.$x'),
    for (final x in requester.strings('typeCodes')) typeLabel(x),
  ];

  List<AccessOptionItemDto> get roleItems => [
    for (final r in options?.roles ?? const <String>[])
      AccessOptionItemDto(key: r, label: strings('roles.$r')),
  ];

  List<AccessOptionItemDto> get typeItems => [
    for (final x in options?.types ?? const <PayloadDto>[])
      AccessOptionItemDto(
        key: '${x.value('code')}',
        label: typeLabel('${x.value('code')}'),
      ),
  ];

  List<AccessOptionItemDto> get siteItems => [
    for (final s in options?.sites ?? const <PayloadDto>[])
      AccessOptionItemDto(key: '${s.value('id')}', label: siteItemLabel(s)),
  ];

  List<AccessOptionItemDto> get capabilityItems => [
    for (final c in options?.capabilities ?? const <PayloadDto>[])
      AccessOptionItemDto(
        key: '${c.value('key')}',
        label: strings('capabilities.name.${c.value('key')}'),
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
    required PayloadDto me,
    required Strings strings,
  }) {
    final view = AccessOptionsViewDto(options: options, strings: strings);
    final myRoles = me.strings('roles');
    final myTypes = me.strings('typeCodes');
    final mySites = {
      for (final s in me.rawList('sites'))
        s is Map ? '${PayloadDto.fromDynamic(s).value('id')}' : '$s',
    };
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
    PayloadDto request, {
    required AccessOptions options,
    required bool canRoles,
    required Strings strings,
  }) {
    final view = AccessOptionsViewDto(options: options, strings: strings);
    final askedCaps = request.strings('capabilityKeys');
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
