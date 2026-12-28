import 'package:flow_mobile/core/domain/capability.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/domain/role_detail_dto.dart';
import 'package:flow_mobile/core/domain/site_dto.dart';

/// One capability in the server catalogue on `/me`, before presentation
/// labels and icons are attached to it.
final class MeCatalogCapability {
  const MeCatalogCapability({
    required this.key,
    required this.area,
    required this.everyone,
    required this.roles,
    required this.enforced,
  });

  final String key;
  final String area;
  final bool everyone;
  final List<String> roles;
  final bool enforced;
}

/// The signed-in account, parsed once from `/me` in the cubit that read
/// it. Guide, account, capabilities, the tour and the access-request
/// card all read these typed fields; no widget takes the payload whole.
final class MeAccount {
  const MeAccount({
    required this.id,
    required this.fullName,
    required this.jobTitle,
    required this.phone,
    required this.publicId,
    required this.email,
    required this.hasAvatar,
    required this.avatarOnFile,
    required this.roles,
    required this.typeCodes,
    required this.sites,
    required this.effective,
    required this.catalogRoles,
    required this.catalogRoleDetails,
    required this.catalogCapabilities,
    this.hasCatalogRoles = true,
    this.hasCatalogRoleDetails = true,
    this.fullNameOrNull,
    this.onboardingCompletedAt,
    this.theme,
    this.accent,
    this.integrationsUsable = 0,
  });

  factory MeAccount.fromPayload(PayloadDto me) {
    final catalog = me.dto('catalog');
    return MeAccount(
      id: me.string('id'),
      fullName: '${me.value('fullName') ?? ''}',
      jobTitle: '${me.value('jobTitle') ?? ''}',
      phone: '${me.value('phone') ?? ''}',
      publicId: '${me.value('publicId') ?? ''}',
      email: '${me.value('email') ?? ''}',
      hasAvatar: me.boolean('hasAvatar'),
      avatarOnFile: me.value('hasAvatar') == true,
      roles: me.strings('roles'),
      typeCodes: me.strings('typeCodes'),
      sites: me.list('sites').map(SiteDto.fromJson).toList(),
      effective: {
        for (final entry in me.dto('effective').entries) entry.key: entry.value,
      },
      catalogRoles: catalog.strings('roles'),
      catalogRoleDetails: catalog
          .list('roleDetails')
          .map(RoleDetailDto.fromPayload)
          .toList(),
      hasCatalogRoles: catalog.value('roles') is List,
      hasCatalogRoleDetails: catalog.value('roleDetails') is List,
      fullNameOrNull: me.string('fullName'),
      onboardingCompletedAt: me.value('onboardingCompletedAt') is String
          ? me.value('onboardingCompletedAt') as String
          : null,
      theme: me.string('theme'),
      accent: me.string('accent'),
      // Connections this account can already use (`integrations.usable`
      // on `/me`, a scoped count — no connection detail or secret): the
      // Guide's integrations/navisionLink topics open on it, as on web,
      // even without an integrations capability. Absent or negative
      // readings count as none.
      integrationsUsable: switch (me.dto('integrations').integer('usable')) {
        final usable? when usable > 0 => usable,
        _ => 0,
      },
      catalogCapabilities: [
        for (final capability in catalog.list('capabilities'))
          MeCatalogCapability(
            key: capability.string('key') ?? '',
            area: capability.string('area') ?? '',
            everyone: capability.boolean('everyone'),
            roles: capability.strings('roles'),
            enforced: capability.boolean('enforced'),
          ),
      ],
    );
  }

  final String? id;
  final String fullName;
  final String jobTitle;
  final String phone;
  final String publicId;
  final String email;

  /// The avatar flag as the profile prints it (truthy readings count).
  final bool hasAvatar;

  /// The avatar flag exactly as sent; only a literal true loads a photo.
  final bool avatarOnFile;
  final List<String> roles;
  final List<String> typeCodes;
  final List<SiteDto> sites;

  /// Effective capability values as sent; the readings below keep the
  /// exact comparisons each screen always made.
  final Map<String, Object?> effective;
  final List<String> catalogRoles;
  final List<RoleDetailDto> catalogRoleDetails;
  final List<MeCatalogCapability> catalogCapabilities;

  /// Whether the catalogue sent these lists at all; an absent list and
  /// an empty one fall back differently in the shell, so both survive.
  final bool hasCatalogRoles;
  final bool hasCatalogRoleDetails;

  /// The name as sent, null when the server sent none.
  final String? fullNameOrNull;

  /// The first-sign-in stamp as sent; only a non-empty string counts as
  /// the tour having been answered.
  final String? onboardingCompletedAt;

  /// The account's saved appearance choices, as sent; null when the
  /// server sent none, so the app keeps its current look.
  final String? theme;
  final String? accent;

  /// How many integration connections this account can already use.
  final int integrationsUsable;

  bool get onboardingDone =>
      onboardingCompletedAt != null && onboardingCompletedAt!.isNotEmpty;

  bool granted(String key) => effective[key] == true;

  bool boolean(String key) {
    final value = effective[key];
    return value == true || value == 1 || value == 'true' || value == '1';
  }

  /// Messages is default-on: only an explicit false turns it off.
  bool notDenied(String key) => effective[key] != false;

  bool grantedAny(List<Capability> capabilities) =>
      capabilities.any((capability) => granted(capability.wire));

  /// Every grant held now, as `role:<code>` / `cap:<key>`.
  Set<String> get grants => {
    for (final role in roles) 'role:$role',
    for (final entry in effective.entries)
      if (entry.value == true) 'cap:${entry.key}',
  };

  /// Grants not in [seen]; empty until a baseline exists.
  Set<String> newGrants(Set<String>? seen) =>
      seen == null ? const {} : grants.difference(seen);
}
