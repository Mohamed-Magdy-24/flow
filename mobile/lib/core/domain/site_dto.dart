import 'package:flow_mobile/core/domain/payload_dto.dart';

/// Typed site (factory) payload at the API boundary.
final class SiteDto {
  const SiteDto({
    required this.id,
    required this.name,
    this.code,
    this.nameEn,
    this.nameAr,
    this.address,
    this.active = true,
  });
  final String id;
  final String name;
  final String? code;
  final String? nameEn;
  final String? nameAr;
  final String? address;
  final bool active;

  factory SiteDto.fromJson(PayloadDto json) => SiteDto(
    id: '${json.value('id') ?? ''}',
    name: '${json.value('name') ?? json.value('nameAr') ?? ''}',
    code: json.string('code'),
    nameEn: json.string('nameEn'),
    nameAr: json.string('nameAr'),
    address: json.string('address'),
    active: json.value('active') != false,
  );

  Map<String, Object?> toJson() => ({
    'id': id,
    'name': name,
    if (code != null) 'code': code,
    if (nameEn != null) 'nameEn': nameEn,
    if (nameAr != null) 'nameAr': nameAr,
    if (address != null) 'address': address,
    'active': active,
  });

  @override
  bool operator ==(Object other) =>
      other is SiteDto &&
      other.id == id &&
      other.name == name &&
      other.code == code &&
      other.nameEn == nameEn &&
      other.nameAr == nameAr &&
      other.address == address &&
      other.active == active;

  @override
  int get hashCode =>
      Object.hash(id, name, code, nameEn, nameAr, address, active);
}
