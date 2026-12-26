import 'package:flow_mobile/core/domain/payload_dto.dart';

/// Typed site (factory) payload at the API boundary.
final class SiteDto {
  const SiteDto({required this.id, required this.name, this.code});
  final String id;
  final String name;
  final String? code;

  factory SiteDto.fromJson(PayloadDto json) => SiteDto(
    id: '${json['id'] ?? ''}',
    name: '${json['name'] ?? json['nameAr'] ?? ''}',
    code: json['code'] as String?,
  );

  PayloadDto toJson() =>
      PayloadDto({'id': id, 'name': name, if (code != null) 'code': code});
}
