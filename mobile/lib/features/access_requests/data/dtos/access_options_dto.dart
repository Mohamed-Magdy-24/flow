import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';

class AccessOptionsDto {
  const AccessOptionsDto({
    required this.roles,
    required this.types,
    required this.sites,
    required this.capabilities,
  });

  factory AccessOptionsDto.fromJson(PayloadDto json) => AccessOptionsDto(
    roles: ((json.value('roles') as List<dynamic>?) ?? const []).cast<String>(),
    types: json.list('types'),
    sites: json.list('sites'),
    capabilities: json.list('capabilities'),
  );

  factory AccessOptionsDto.fromEntity(AccessOptions entity) => AccessOptionsDto(
    roles: entity.roles,
    types: entity.types,
    sites: entity.sites,
    capabilities: entity.capabilities,
  );

  final List<String> roles;
  final List<PayloadDto> types;
  final List<PayloadDto> sites;
  final List<PayloadDto> capabilities;

  AccessOptions toEntity() => AccessOptions(
    roles: roles,
    types: types,
    sites: sites,
    capabilities: capabilities,
  );

  PayloadDto toJson() => PayloadDto({
    'roles': roles,
    'types': types,
    'sites': sites,
    'capabilities': capabilities,
  });
}
