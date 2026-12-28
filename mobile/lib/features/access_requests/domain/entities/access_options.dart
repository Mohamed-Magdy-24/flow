import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/domain/site_dto.dart';

/// One document type on offer in an access request.
final class AccessTypeOption {
  const AccessTypeOption({
    required this.code,
    required this.nameAr,
    required this.nameEn,
  });

  factory AccessTypeOption.fromPayload(PayloadDto payload) => AccessTypeOption(
    code: payload.value('code'),
    nameAr: payload.value('nameAr'),
    nameEn: payload.value('nameEn'),
  );

  final Object? code;
  final Object? nameAr;
  final Object? nameEn;

  Map<String, Object?> toJson() =>
      ({'code': code, 'nameAr': nameAr, 'nameEn': nameEn});

  @override
  bool operator ==(Object other) =>
      other is AccessTypeOption &&
      other.code == code &&
      other.nameAr == nameAr &&
      other.nameEn == nameEn;

  @override
  int get hashCode => Object.hash(code, nameAr, nameEn);
}

/// One capability on offer in an access request.
final class AccessCapabilityOption {
  const AccessCapabilityOption({required this.key});

  factory AccessCapabilityOption.fromPayload(PayloadDto payload) =>
      AccessCapabilityOption(key: payload.value('key'));

  final Object? key;

  Map<String, Object?> toJson() => ({'key': key});

  @override
  bool operator ==(Object other) =>
      other is AccessCapabilityOption && other.key == key;

  @override
  int get hashCode => key.hashCode;
}

/// What the grant model offers in an access request: roles, document types, factories and capabilities.
class AccessOptions {
  const AccessOptions({
    required this.roles,
    required this.types,
    required this.sites,
    required this.capabilities,
  });

  final List<String> roles;
  final List<AccessTypeOption> types;
  final List<SiteDto> sites;
  final List<AccessCapabilityOption> capabilities;
}
