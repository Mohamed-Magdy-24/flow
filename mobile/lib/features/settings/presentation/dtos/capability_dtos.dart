import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// The area a capability belongs to, with the heading icon and translation
/// key the capabilities screen prints. An area the app does not know yet
/// still lists, under the generic icon and its own key, as before.
enum CapabilityArea {
  visibility('visibility', LucideIcons.eye),
  documents('documents', LucideIcons.fileText),
  files('files', LucideIcons.paperclip),
  approvals('approvals', LucideIcons.checkCheck),
  tracking('tracking', LucideIcons.route),
  reports('reports', LucideIcons.chartPie),
  archive('archive', LucideIcons.archive),
  users('users', LucideIcons.users),
  security('security', LucideIcons.shieldCheck),
  communication('communication', LucideIcons.megaphone),
  delegations('delegations', LucideIcons.userCheck),
  other('', LucideIcons.slidersHorizontal);

  const CapabilityArea(this.wire, this.icon);

  final String wire;
  final IconData icon;

  String labelKeyFor(String wireArea) => 'capabilities.area.$wireArea';

  static CapabilityArea fromWire(String wire) => values.firstWhere(
    (area) => area.wire == wire,
    orElse: () => CapabilityArea.other,
  );
}

/// One capability from the catalogue: its key, area, and who holds it by
/// role before any per-person override.
class CapabilityDto {
  const CapabilityDto({
    required this.key,
    required this.area,
    required this.areaWire,
    required this.everyone,
    required this.roles,
    required this.enforced,
  });

  factory CapabilityDto.fromCatalog(MeCatalogCapability capability) =>
      CapabilityDto(
        key: capability.key,
        area: CapabilityArea.fromWire(capability.area),
        areaWire: capability.area,
        everyone: capability.everyone,
        roles: capability.roles,
        enforced: capability.enforced,
      );

  final String key;
  final CapabilityArea area;

  /// The area as the server named it; headings translate by this, so an
  /// unknown area keeps its own heading instead of the generic one.
  final String areaWire;
  final bool everyone;
  final List<String> roles;
  final bool enforced;

  String get nameKey => 'capabilities.name.$key';
  String get areaLabelKey => area.labelKeyFor(areaWire);

  /// Whether the person's roles already grant this, before overrides.
  bool heldByRole(List<String> roleCodes) =>
      everyone || roles.any(roleCodes.contains);
}

/// The override chosen for one capability: follow the roles, allow, or deny.
/// [wire] is what the server stores; the default chip's label is completed
/// with the state it falls back to, so it is built in the view DTO.
enum CapabilityValue {
  byDefault('default', 'capabilities.default'),
  allow('allow', 'capabilities.allow'),
  deny('deny', 'capabilities.deny');

  const CapabilityValue(this.wire, this.labelKey);

  final String wire;
  final String labelKey;

  /// The fill of the chosen chip.
  Color get tone => switch (this) {
    CapabilityValue.allow => Palette.success,
    CapabilityValue.deny => Palette.danger,
    CapabilityValue.byDefault => Palette.text,
  };

  /// Null for a stored value this app does not know: no chip reads as
  /// chosen then, exactly as the raw comparison behaved before.
  static CapabilityValue? fromWire(String? wire) {
    for (final value in values) {
      if (value.wire == wire) return value;
    }
    return null;
  }
}

/// How long a saved override lasts. [wire] is the chip's identity and the
/// translation key suffix; [length] is added to the save time.
enum CapabilityDuration {
  none('none', null),
  day('day', Duration(days: 1)),
  week('week', Duration(days: 7)),
  month('month', Duration(days: 30));

  const CapabilityDuration(this.wire, this.length);

  final String wire;
  final Duration? length;

  String get labelKey => 'g.dur.$wire';
}

/// One stored (or about to be saved) per-person override: the capability,
/// allow or deny, the factory or department it is limited to, and when it
/// ends. [expiresAt] is kept as the server sent it so an unchanged grant
/// resaves its own end date byte for byte; [includeExpiry] separates
/// "ends never, say nothing" from "the stored end, even when null".
class CapabilityOverrideDto {
  const CapabilityOverrideDto({
    required this.key,
    required this.effect,
    this.siteId,
    this.departmentId,
    this.expiresAt,
    this.includeExpiry = false,
  });

  factory CapabilityOverrideDto.fromPayload(SettingsPayload override) =>
      CapabilityOverrideDto(
        key: override.string('key') ?? '',
        effect: override.string('effect') ?? '',
        siteId: override.string('siteId'),
        departmentId: override.string('departmentId'),
        expiresAt: override.value('expiresAt'),
        includeExpiry: true,
      );

  final String key;
  final String effect;
  final String? siteId;
  final String? departmentId;
  final Object? expiresAt;
  final bool includeExpiry;

  /// Identity in the stored-overrides map: key|site|department.
  String get mapKey => '$key|${siteId ?? ''}|${departmentId ?? ''}';

  CapabilityOverrideDto withExpiry(Object? value, {required bool include}) =>
      CapabilityOverrideDto(
        key: key,
        effect: effect,
        siteId: siteId,
        departmentId: departmentId,
        expiresAt: value,
        includeExpiry: include,
      );

  Map<String, Object?> toPayload() => {
    'key': key,
    'effect': effect,
    if (siteId != null && siteId!.isNotEmpty) 'siteId': siteId,
    if (departmentId != null && departmentId!.isNotEmpty)
      'departmentId': departmentId,
    if (includeExpiry) 'expiresAt': expiresAt,
  };
}
