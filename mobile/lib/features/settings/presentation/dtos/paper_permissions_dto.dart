import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

/// One paper right a person holds, or is being given (#34): a kind at
/// one location, and for a route kind the location it sends to.
class PaperGrantDto {
  const PaperGrantDto({
    required this.permission,
    required this.siteId,
    required this.counterpartSiteId,
    this.siteCode = '',
    this.counterpartSiteCode,
  });

  factory PaperGrantDto.fromPayload(SettingsPayload payload) => PaperGrantDto(
    permission: payload.stringOr('permission'),
    siteId: payload.stringOr('siteId'),
    counterpartSiteId: payload.string('counterpartSiteId'),
    siteCode: payload.stringOr('siteCode'),
    counterpartSiteCode: payload.string('counterpartSiteCode'),
  );

  final String permission;
  final String siteId;
  final String? counterpartSiteId;
  final String siteCode;
  final String? counterpartSiteCode;

  /// Identity for ticking: kind, location and destination together.
  String get key => '$permission|$siteId|${counterpartSiteId ?? ''}';

  Map<String, Object?> toPayload() => {
    'permission': permission,
    'siteId': siteId,
    'counterpartSiteId': counterpartSiteId,
  };
}

/// A kind of paper right the server offers: held at a location, or a
/// route between two of them.
class PaperKindDto {
  const PaperKindDto({required this.code, required this.direction});

  factory PaperKindDto.fromPayload(SettingsPayload payload) => PaperKindDto(
    code: payload.stringOr('code'),
    direction: payload.stringOr('direction'),
  );

  final String code;
  final String direction;

  bool get isRoute => direction == 'route';
}

/// One location in the paper-rights overview.
class PaperSiteDto {
  const PaperSiteDto({
    required this.id,
    required this.code,
    required this.nameEn,
    required this.nameAr,
  });

  factory PaperSiteDto.fromPayload(SettingsPayload payload) => PaperSiteDto(
    id: payload.stringOr('id'),
    code: payload.stringOr('code'),
    nameEn: payload.stringOr('nameEn'),
    nameAr: payload.stringOr('nameAr'),
  );

  final String id;
  final String code;
  final String nameEn;
  final String nameAr;

  String nameFor(bool isAr) => isAr ? nameAr : nameEn;
}

/// One person with the locations they belong to and the paper rights
/// they hold there.
class PaperPersonDto {
  const PaperPersonDto({
    required this.id,
    required this.publicId,
    required this.fullName,
    required this.siteIds,
    required this.grants,
  });

  factory PaperPersonDto.fromPayload(SettingsPayload payload) => PaperPersonDto(
    id: payload.stringOr('id'),
    publicId: payload.stringOr('publicId'),
    fullName: payload.stringOr('fullName'),
    siteIds: payload.strings('siteIds'),
    grants: [
      for (final grant in payload.list('grants'))
        PaperGrantDto.fromPayload(grant),
    ],
  );

  final String id;
  final String publicId;
  final String fullName;
  final List<String> siteIds;
  final List<PaperGrantDto> grants;
}

/// The whole paper-rights overview the web screen reads (#34).
class PaperPermissionsOverviewDto {
  const PaperPermissionsOverviewDto({
    required this.kinds,
    required this.sites,
    required this.users,
  });

  factory PaperPermissionsOverviewDto.fromPayload(
    SettingsPayload payload,
  ) => PaperPermissionsOverviewDto(
    kinds: [
      for (final kind in payload.list('kinds')) PaperKindDto.fromPayload(kind),
    ],
    sites: [
      for (final site in payload.list('sites')) PaperSiteDto.fromPayload(site),
    ],
    users: [
      for (final user in payload.list('users'))
        PaperPersonDto.fromPayload(user),
    ],
  );

  final List<PaperKindDto> kinds;
  final List<PaperSiteDto> sites;
  final List<PaperPersonDto> users;
}
