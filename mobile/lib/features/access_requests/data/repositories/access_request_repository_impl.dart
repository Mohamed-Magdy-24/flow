import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_request.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_request_grant.dart';
import 'package:flow_mobile/features/access_requests/domain/repositories/access_request_repository.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/access_requests/data/dtos/access_request_dto.dart';

class AccessRequestRepositoryImpl implements AccessRequestRepository {
  const AccessRequestRepositoryImpl(this._api);
  final ApiClient _api;

  /// The options aggregate, parsed once here at the data boundary into
  /// the typed [AccessOptions] the feature reads.
  @override
  Future<AccessOptions> options() async {
    final json = await _api.getDto(ApiPaths.accessRequestOptions);
    return AccessOptions(
      roles: json.strings('roles'),
      types: [
        for (final row in json.list('types')) AccessTypeOption.fromPayload(row),
      ],
      sites: json.list('sites').map(SiteDto.fromJson).toList(),
      capabilities: [
        for (final row in json.list('capabilities'))
          AccessCapabilityOption.fromPayload(row),
      ],
    );
  }

  @override
  Future<List<AccessRequest>> mine() async => [
    for (final row in (await _api.getDto(
      ApiPaths.accessRequestsMine,
    )).list('items'))
      accessRequestFromPayload(row),
  ];

  @override
  Future<List<AccessRequest>> forApproval() async => [
    for (final row in (await _api.getDto(
      ApiPaths.accessRequests,
    )).list('items'))
      accessRequestFromPayload(row),
  ];

  @override
  Future<void> submit({
    required String reason,
    required List<String> roles,
    required List<String> types,
    required List<String> sites,
    required List<String> capabilities,
  }) async {
    await _api.postDto(ApiPaths.accessRequests, {
      'reason': reason,
      'roleCodes': roles,
      'typeCodes': types,
      'siteIds': sites,
      'capabilityKeys': capabilities,
    });
  }

  @override
  Future<void> cancel(String id) =>
      _api.post(ApiPaths.accessRequestAction(id, 'cancel'), {});

  @override
  Future<void> decide(String id, String action, AccessDecision decision) =>
      _api.post(ApiPaths.accessRequestAction(id, action), {
        if (decision.roleCodes != null) 'roleCodes': decision.roleCodes,
        if (decision.typeCodes != null) 'typeCodes': decision.typeCodes,
        if (decision.siteIds != null) 'siteIds': decision.siteIds,
        if (decision.capabilityKeys != null)
          'capabilityKeys': decision.capabilityKeys,
        if (decision.note != null) 'note': decision.note,
      });
}
