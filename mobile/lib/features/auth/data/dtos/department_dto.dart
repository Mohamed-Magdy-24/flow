import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/auth/domain/entities/department.dart';

class DepartmentDto {
  const DepartmentDto({
    required this.id,
    required this.siteCode,
    required this.nameEn,
    required this.nameAr,
  });

  factory DepartmentDto.fromJson(PayloadDto json) => DepartmentDto(
    id: json.string('id')!,
    siteCode: json.string('siteCode')!,
    nameEn: json.string('nameEn')!,
    nameAr: json.string('nameAr')!,
  );

  factory DepartmentDto.fromEntity(Department entity) => DepartmentDto(
    id: entity.id,
    siteCode: entity.siteCode,
    nameEn: entity.nameEn,
    nameAr: entity.nameAr,
  );

  final String id;
  final String siteCode;
  final String nameEn;
  final String nameAr;

  Department toEntity() =>
      Department(id: id, siteCode: siteCode, nameEn: nameEn, nameAr: nameAr);

  PayloadDto toJson() => PayloadDto({
    'id': id,
    'siteCode': siteCode,
    'nameEn': nameEn,
    'nameAr': nameAr,
  });
}
