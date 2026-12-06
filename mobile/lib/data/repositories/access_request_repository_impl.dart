import '../../core/api_paths.dart';
import '../../domain/entities/access_options.dart';
import '../../domain/json.dart';
import '../../domain/repositories/access_request_repository.dart';
import '../api_client.dart';

class AccessRequestRepositoryImpl implements AccessRequestRepository {
  const AccessRequestRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<AccessOptions> options() async => AccessOptions.fromJson(await _api.getMap(ApiPaths.accessRequestOptions));

  @override
  Future<List<JsonMap>> mine() async => (await _api.getMap(ApiPaths.accessRequestsMine)).list('items');

  @override
  Future<List<JsonMap>> forApproval() async => (await _api.getMap(ApiPaths.accessRequests)).list('items');

  @override
  Future<void> submit({required String reason, required List<String> roles, required List<String> types, required List<String> sites, required List<String> capabilities}) async {
    await _api.postMap(ApiPaths.accessRequests, {'reason': reason, 'roleCodes': roles, 'typeCodes': types, 'siteIds': sites, 'capabilityKeys': capabilities});
  }

  @override
  Future<void> cancel(String id) => _api.post(ApiPaths.accessRequestAction(id, 'cancel'), {});

  @override
  Future<void> decide(String id, String action, JsonMap body) => _api.post(ApiPaths.accessRequestAction(id, action), body);
}
