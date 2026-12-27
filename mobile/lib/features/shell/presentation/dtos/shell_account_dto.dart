import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_capabilities_dto.dart';

export 'package:flow_mobile/features/shell/presentation/dtos/shell_capabilities_dto.dart';

/// One location the signed-in account belongs to, display-ready.
class ShellSiteDto {
  const ShellSiteDto({
    required this.id,
    required this.code,
    required this.nameEn,
    required this.nameAr,
  });

  factory ShellSiteDto.fromPayload(PayloadDto site) => ShellSiteDto(
    id: '${site.value('id')}',
    code: site.string('code'),
    nameEn: site.string('nameEn'),
    nameAr: site.string('nameAr'),
  );

  final String id;
  final String? code;
  final String? nameEn;
  final String? nameAr;

  /// The short label the pickers print: the code, else the English name.
  String get shortLabel => '${code ?? nameEn}';

  /// The full label the filter sheet prints, in the reader's language.
  String label(Strings t) =>
      '${t.isAr ? nameAr ?? nameEn : nameEn ?? nameAr ?? code}';
}

/// The signed-in account as the shell prints and gates on it, parsed once
/// from the `/me` payload. Widgets render these fields; they never index
/// the payload themselves.
class ShellAccountDto {
  const ShellAccountDto({
    required this.id,
    required this.fullName,
    required this.roles,
    required this.sites,
    required this.capabilities,
    required this.effective,
    required this.catalogRoles,
    required this.usersRoleCatalog,
    required this.usersRoleDetails,
  });

  factory ShellAccountDto.fromPayload(PayloadDto? me) {
    final payload = me ?? const PayloadDto.empty();
    final effective = payload.dto('effective');
    final catalog = payload.dto('catalog');
    return ShellAccountDto(
      id: payload.string('id'),
      fullName: '${payload.value('fullName') ?? ''}',
      roles: payload.strings('roles'),
      sites: [
        for (final site in payload.list('sites'))
          ShellSiteDto.fromPayload(site),
      ],
      capabilities: ShellCapabilitiesDto.fromPayload(effective),
      effective: effective,
      catalogRoles: catalog.strings('roles'),
      usersRoleCatalog: _usersRoleCatalog(catalog),
      usersRoleDetails: _usersRoleDetails(catalog),
    );
  }

  final String? id;
  final String fullName;
  final List<String> roles;
  final List<ShellSiteDto> sites;
  final ShellCapabilitiesDto capabilities;

  /// The raw effective map, handed to screens whose contract takes it.
  final PayloadDto effective;

  /// Role codes the share picker offers; empty when the server sent none.
  final List<String> catalogRoles;

  /// Role codes and details the users screen offers, falling back to the
  /// seeded catalog when the server sent none.
  final List<String> usersRoleCatalog;
  final List<PayloadDto> usersRoleDetails;

  /// Anyone beyond the plain standard role sees the approval queues.
  bool get approver => roles.any((role) => role != 'standard_user');

  String roleLabels(Strings t) =>
      roles.map((role) => t('roles.$role')).join(' · ');

  /// Changes whenever the account or its roles do; the guide badge is
  /// re-read once per signature.
  String get guideSignature => '$id:$roles';

  static List<String> _usersRoleCatalog(PayloadDto catalog) {
    final roles = catalog.value('roles');
    if (roles is! List) return AppConfig.fallbackRoles;
    return [for (final role in roles) '$role'];
  }

  static List<PayloadDto> _usersRoleDetails(PayloadDto catalog) {
    final details = catalog.value('roleDetails');
    if (details is! List) return AppConfig.fallbackRoleDetails;
    return [for (final detail in details) PayloadDto.fromDynamic(detail)];
  }
}
