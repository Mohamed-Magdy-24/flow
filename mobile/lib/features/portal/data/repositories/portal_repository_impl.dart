import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/portal/domain/entities/portal_rows.dart';
import 'package:flow_mobile/features/portal/domain/repositories/portal_repository.dart';

class PortalRepositoryImpl implements PortalRepository {
  const PortalRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<List<PortalConnectionRow>> connections() async => [
    for (final row in (await _api.getDto(
      ApiPaths.portalConnections,
    )).list('items'))
      PortalConnectionRow.fromPayload(row),
  ];

  @override
  Future<void> connect({
    required String username,
    required String password,
    required String environment,
  }) async {
    await _api.postDto(ApiPaths.portalConnections, {
      'username': username,
      'password': password,
      'environment': environment,
    });
  }

  @override
  Future<void> disconnect(String id) =>
      _api.delete(ApiPaths.portalConnection(id));

  @override
  Future<List<PortalPaperRow>> papers(
    String id, {
    String? query,
    String? type,
    String? from,
    String? to,
  }) async => [
    for (final row in (await _api.getDto(
      ApiPaths.portalPapers(id, query: query, type: type, from: from, to: to),
    )).list('items'))
      PortalPaperRow.fromPayload(row),
  ];

  @override
  Future<List<int>> paperPdf(String id, String uuid) =>
      _api.download(ApiPaths.portalPaperPdf(id, uuid));

  @override
  Future<void> act(
    String id,
    String uuid, {
    required String action,
    String? reason,
  }) async {
    await _api.postDto(ApiPaths.portalPaperAction(id, uuid), {
      'action': action,
      if (reason != null && reason.isNotEmpty) 'reason': reason,
    });
  }
}
