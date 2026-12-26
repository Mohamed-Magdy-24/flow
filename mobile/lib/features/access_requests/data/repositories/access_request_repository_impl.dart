import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/access_requests/domain/repositories/access_request_repository.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/access_requests/data/dtos/access_options_dto.dart';

class AccessRequestRepositoryImpl implements AccessRequestRepository {
  const AccessRequestRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<AccessOptions> options() async => AccessOptionsDto.fromJson(
    await _api.getDto(ApiPaths.accessRequestOptions),
  ).toEntity();

  @override
  Future<List<PayloadDto>> mine() async =>
      (await _api.getDto(ApiPaths.accessRequestsMine)).list('items');

  @override
  Future<List<PayloadDto>> forApproval() async =>
      (await _api.getDto(ApiPaths.accessRequests)).list('items');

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
  Future<void> decide(String id, String action, PayloadDto body) =>
      _api.post(ApiPaths.accessRequestAction(id, action), body);
}
