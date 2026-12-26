import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/portal/domain/repositories/portal_repository.dart';

class PortalRepositoryImpl implements PortalRepository {
  const PortalRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<JsonMap> connections() => _api.getMap(ApiPaths.portalConnections);

  @override
  Future<JsonMap> connect({
    required String username,
    required String password,
    required String environment,
  }) => _api.postMap(ApiPaths.portalConnections, {
    'username': username,
    'password': password,
    'environment': environment,
  });

  @override
  Future<void> disconnect(String id) =>
      _api.delete(ApiPaths.portalConnection(id));

  @override
  Future<JsonMap> papers(
    String id, {
    String? query,
    String? type,
    String? from,
    String? to,
  }) => _api.getMap(
    ApiPaths.portalPapers(id, query: query, type: type, from: from, to: to),
  );

  @override
  Future<List<int>> paperPdf(String id, String uuid) =>
      _api.download(ApiPaths.portalPaperPdf(id, uuid));

  @override
  Future<JsonMap> act(
    String id,
    String uuid, {
    required String action,
    String? reason,
  }) => _api.postMap(ApiPaths.portalPaperAction(id, uuid), {
    'action': action,
    if (reason != null && reason.isNotEmpty) 'reason': reason,
  });
}
