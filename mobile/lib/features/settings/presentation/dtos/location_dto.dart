import 'package:flow_mobile/core/domain/payload_dto.dart';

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

  factory LocationDto.fromPayload(PayloadDto site) => LocationDto(
    id: site.string('id'),
    code: site.value('code'),
    nameAr: site.value('nameAr'),
    nameEn: site.value('nameEn'),
    address: site.value('address'),
    active: site.value('active') != false,
  );

  static List<LocationDto> listFromPayloads(List<PayloadDto> sites) => [
    for (final site in sites) LocationDto.fromPayload(site),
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

  PayloadDto get createPayload => PayloadDto({
    'code': code.trim(),
    'nameEn': nameEn.trim(),
    'nameAr': nameAr.trim(),
    if (address.trim().isNotEmpty) 'address': address.trim(),
  });

  PayloadDto get updatePayload => PayloadDto({
    'nameEn': nameEn.trim(),
    'nameAr': nameAr.trim(),
    'address': address.trim(),
    'active': active,
  });
}
