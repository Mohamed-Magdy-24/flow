import 'package:flow_mobile/core/domain/site_dto.dart';

/// A location (site) as the Locations screen prints and edits it.
class LocationDto {
  const LocationDto({
    required this.id,
    required this.code,
    required this.nameAr,
    required this.nameEn,
    required this.address,
    required this.active,
  });

  factory LocationDto.fromSite(SiteDto site) => LocationDto(
    id: site.id,
    code: site.code,
    nameAr: site.nameAr,
    nameEn: site.nameEn,
    address: site.address,
    active: site.active,
  );

  static List<LocationDto> listFromSites(List<SiteDto> sites) => [
    for (final site in sites) LocationDto.fromSite(site),
  ];

  final String? id;

  /// Kept as the server sent them: the row prints them verbatim.
  final Object? code;
  final Object? nameAr;
  final Object? nameEn;
  final Object? address;
  final bool active;

  String titleFor(bool isAr) => '$code · ${isAr ? nameAr : nameEn}';
  bool get hasAddress => '${address ?? ''}'.isNotEmpty;
  String get addressLabel => '$address';
  String get codeLabel => '$code';
  String get codeText => '${code ?? ''}';
  String get nameEnText => '${nameEn ?? ''}';
  String get nameArText => '${nameAr ?? ''}';
  String get addressText => '${address ?? ''}';
}

/// The create/edit sheet's draft: what validity means, and the payloads
/// the two saves send, decided once instead of inside the sheet's build.
class LocationDraftDto {
  const LocationDraftDto({
    required this.code,
    required this.nameEn,
    required this.nameAr,
    required this.address,
    required this.active,
    required this.isNew,
  });

  final String code;
  final String nameEn;
  final String nameAr;
  final String address;
  final bool active;
  final bool isNew;

  bool get valid =>
      (!isNew || RegExp(r'^[A-Z0-9]{1,8}$').hasMatch(code.trim())) &&
      nameEn.trim().isNotEmpty &&
      nameAr.trim().isNotEmpty;

  Map<String, Object?> get createPayload => {
    'code': code.trim(),
    'nameEn': nameEn.trim(),
    'nameAr': nameAr.trim(),
    if (address.trim().isNotEmpty) 'address': address.trim(),
  };

  Map<String, Object?> get updatePayload => {
    'nameEn': nameEn.trim(),
    'nameAr': nameAr.trim(),
    'address': address.trim(),
    'active': active,
  };
}
