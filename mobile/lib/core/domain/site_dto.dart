import 'package:flow_mobile/core/domain/payload_dto.dart';

/// Typed site (factory) payload at the API boundary.
final class SiteDto {
  const SiteDto({required this.id, required this.name, this.code});
  final String id;
  final String name;
  final String? code;

  factory SiteDto.fromJson(PayloadDto json) => SiteDto(
    id: '${json.value('id') ?? ''}',
    name: '${json.value('name') ?? json.value('nameAr') ?? ''}',
    code: json.string('code'),
  );

  PayloadDto toJson() =>
      PayloadDto({'id': id, 'name': name, if (code != null) 'code': code});
}
