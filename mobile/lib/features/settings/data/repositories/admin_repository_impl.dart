import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/core/network/api_client.dart';

class AdminRepositoryImpl implements AdminRepository {
  const AdminRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<List<JsonMap>> documentTypes() async =>
      (await _api.getMap(ApiPaths.adminDocumentTypes)).list('items');

  @override
  Future<void> createDocumentType(JsonMap definition) async {
    await _api.postMap(ApiPaths.adminDocumentTypes, definition);
  }

  @override
  Future<List<JsonMap>> cycles() async =>
      ((await _api.getMap(ApiPaths.adminCycles))['items'] as List<dynamic>? ??
              const [])
          .cast<JsonMap>();

  @override
  Future<List<JsonMap>> integrations() async =>
      ((await _api.getMap(ApiPaths.integrations))['items'] as List<dynamic>? ??
              const [])
          .cast<JsonMap>();

  @override
  Future<List<JsonMap>> integrationCalls({
    String direction = '',
    String state = '',
  }) async =>
      ((await _api.getMap(
                    ApiPaths.integrationCalls(
                      direction: direction,
                      state: state,
                    ),
                  ))['items']
                  as List<dynamic>? ??
              const [])
          .cast<JsonMap>();

  @override
  Future<void> replayIntegrationCall(String id) =>
      _api.post(ApiPaths.integrationCallReplay(id), {});

  @override
  Future<void> updateDocumentType(String id, JsonMap definition) =>
      _api.put(ApiPaths.adminDocumentType(id), definition);

  @override
  Future<JsonMap> uploadPdfTemplate(
    String id,
    String filename,
    List<int> bytes,
  ) => _api.uploadMap(ApiPaths.adminPdfTemplate(id), filename, bytes);

  @override
  Future<JsonMap> accessUsers() => _api.getMap(ApiPaths.accessUsers);

  @override
  Future<JsonMap> accessOptions() => _api.getMap(ApiPaths.accessOptions);

  @override
  Future<void> saveAccess(String userId, JsonMap access) =>
      _api.put(ApiPaths.accessUser(userId), access);

  @override
  Future<JsonMap> capabilities(String userId) =>
      _api.getMap(ApiPaths.accessUserCapabilities(userId));

  @override
  Future<void> saveCapabilities(String userId, List<JsonMap> overrides) => _api
      .put(ApiPaths.accessUserCapabilities(userId), {'overrides': overrides});

  @override
  Future<void> setReadOnly(String userId, bool readOnly) =>
      _api.put(ApiPaths.accessUserReadOnly(userId), {'readOnly': readOnly});

  @override
  Future<List<JsonMap>> users({bool includeDisabled = false}) async =>
      (await _api.getMap(ApiPaths.userList(includeDisabled: includeDisabled)))
          .list('items');

  @override
  Future<void> createUser(JsonMap user) async {
    await _api.postMap(ApiPaths.users, user);
  }

  @override
  Future<void> setUserRoles(String userId, List<String> roleCodes) =>
      _api.put(ApiPaths.userRoles(userId), {'roleCodes': roleCodes});

  @override
  Future<void> setUserSites(String userId, List<String> siteIds) =>
      _api.put(ApiPaths.userSites(userId), {'siteIds': siteIds});

  @override
  Future<void> setUserStatus(String userId, {required bool active}) =>
      _api.patch(ApiPaths.accessUserStatus(userId), {
        'status': active ? 'active' : 'disabled',
      });

  @override
  Future<String?> resetPassword(String userId) async =>
      (await _api.postMap(
            ApiPaths.accessUserPasswordReset(userId),
            {},
          ))['temporaryPassword']
          as String?;

  @override
  Future<void> endUserSessions(String userId) =>
      _api.delete(ApiPaths.accessUserSessions(userId));

  @override
  Future<List<JsonMap>> sites() async =>
      (await _api.getMap(ApiPaths.sites)).list('items');

  @override
  Future<void> createSite(JsonMap site) async {
    await _api.postMap(ApiPaths.sites, site);
  }

  @override
  Future<void> updateSite(String id, JsonMap site) =>
      _api.patch(ApiPaths.site(id), site);
}
