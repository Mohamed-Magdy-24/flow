import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/domain/effective_capabilities_dto.dart';
import 'package:flow_mobile/core/domain/role_detail_dto.dart';
import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_capabilities_dto.dart';

export 'package:flow_mobile/features/shell/presentation/dtos/shell_capabilities_dto.dart';

/// One location the signed-in account belongs to, display-ready.
class ShellSiteDto {
  const ShellSiteDto({
    required this.id,
    required this.code,
    required this.name,
    required this.nameEn,
    required this.nameAr,
    required this.address,
    required this.active,
  });

  factory ShellSiteDto.fromSite(SiteDto site) => ShellSiteDto(
    id: site.id,
    code: site.code,
    name: site.name,
    nameEn: site.nameEn,
    nameAr: site.nameAr,
    address: site.address,
    active: site.active,
  );

  final String id;
  final String? code;

  /// The location's name as the pickers that take a [SiteDto] print it.
  final String name;
  final String? nameEn;
  final String? nameAr;
  final String? address;
  final bool active;

  /// The shape the home, drawer and new-document pickers take.
  SiteDto get site => SiteDto(
    id: id,
    name: name,
    code: code,
    nameEn: nameEn,
    nameAr: nameAr,
    address: address,
    active: active,
  );

  /// The short label the pickers print: the code, else the English name.
  String get shortLabel => '${code ?? nameEn}';

  /// The full label the filter sheet prints, in the reader's language.
  String label(Strings t) =>
      '${t.isAr ? nameAr ?? nameEn : nameEn ?? nameAr ?? code}';
}

/// The signed-in account as the shell prints and gates on it, built
/// from the typed `/me` entity. Widgets render these fields; they never
/// index a payload themselves.
class ShellAccountDto {
  const ShellAccountDto({
    required this.id,
    required this.fullName,
    required this.greetingName,
    required this.roles,
    required this.sites,
    required this.capabilities,
    required this.effective,
    required this.catalogRoles,
    required this.usersRoleCatalog,
    required this.usersRoleDetails,
  });

  /// No account read yet: empty, nothing invented.
  const ShellAccountDto.empty()
    : id = null,
      fullName = '',
      greetingName = null,
      roles = const [],
      sites = const [],
      capabilities = const ShellCapabilitiesDto.empty(),
      effective = const EffectiveCapabilitiesDto.empty(),
      catalogRoles = const [],
      usersRoleCatalog = const [],
      usersRoleDetails = AppConfig.fallbackRoleDetails;

  /// The account from the typed `/me` entity, parsed once at the data
  /// boundary; the catalogue fallbacks read as the server sent them.
  factory ShellAccountDto.fromMe(MeAccount me) => ShellAccountDto(
    id: me.id,
    fullName: me.fullName,
    greetingName: me.fullNameOrNull,
    roles: me.roles,
    sites: [for (final site in me.sites) ShellSiteDto.fromSite(site)],
    capabilities: ShellCapabilitiesDto.fromValues(me.effective),
    effective: EffectiveCapabilitiesDto(me.effective),
    catalogRoles: me.catalogRoles,
    usersRoleCatalog: me.hasCatalogRoles
        ? me.catalogRoles
        : AppConfig.fallbackRoles,
    usersRoleDetails: me.hasCatalogRoleDetails
        ? me.catalogRoleDetails
        : AppConfig.fallbackRoleDetails,
  );

  final String? id;
  final String fullName;

  /// The name home greets by; null when the server sent none, so the
  /// greeting stays generic instead of printing an empty name.
  final String? greetingName;
  final List<String> roles;
  final List<ShellSiteDto> sites;
  final ShellCapabilitiesDto capabilities;

  /// The effective capabilities as typed readings, handed to the screens
  /// that gate on them.
  final EffectiveCapabilitiesDto effective;

  /// Role codes the share picker offers; empty when the server sent none.
  final List<String> catalogRoles;

  /// Role codes and details the users screen offers, falling back to the
  /// seeded catalog when the server sent none.
  final List<String> usersRoleCatalog;
  final List<RoleDetailDto> usersRoleDetails;

  /// Anyone beyond the plain standard role sees the approval queues.
  bool get approver => roles.any((role) => role != 'standard_user');

  String roleLabels(Strings t) =>
      roles.map((role) => t('roles.$role')).join(' · ');

  /// Changes whenever the account or its roles do; the guide badge is
  /// re-read once per signature.
  String get guideSignature => '$id:$roles';
}
