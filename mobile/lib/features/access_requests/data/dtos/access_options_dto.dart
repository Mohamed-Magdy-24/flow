import 'package:flow_mobile/core/domain/site_dto.dart';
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
    roles: json.strings('roles'),
    types: [for (final item in json.list('types')) AccessTypeOption.fromPayload(item)],
    sites: [for (final item in json.list('sites')) SiteDto.fromJson(item)],
    capabilities: [for (final item in json.list('capabilities')) AccessCapabilityOption.fromPayload(item)],
  );

  factory AccessOptionsDto.fromEntity(AccessOptions entity) => AccessOptionsDto(
    roles: entity.roles,
    types: entity.types,
    sites: entity.sites,
    capabilities: entity.capabilities,
  );

  final List<String> roles;
  final List<AccessTypeOption> types;
  final List<SiteDto> sites;
  final List<AccessCapabilityOption> capabilities;

  AccessOptions toEntity() => AccessOptions(
    roles: roles,
    types: types,
    sites: sites,
    capabilities: capabilities,
  );

  PayloadDto toJson() => PayloadDto({
    'roles': roles,
    'types': [for (final type in types) type.toJson()],
    'sites': [for (final site in sites) site.toJson()],
    'capabilities': [for (final capability in capabilities) capability.toJson()],
  });
}
