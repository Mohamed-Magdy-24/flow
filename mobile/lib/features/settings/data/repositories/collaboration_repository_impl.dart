import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/core/network/api_client.dart';

class CollaborationRepositoryImpl implements CollaborationRepository {
  const CollaborationRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<List<JsonMap>> directory() async =>
      (await _api.getMap(ApiPaths.directory)).list('items');

  @override
  Future<int> announce(String title, String body) async {
    final res = await _api.postMap(ApiPaths.announce, {
      'title': title,
      'body': body.isEmpty ? title : body,
    });
    return (res['sent'] as num?)?.toInt() ?? 0;
  }

  @override
  Future<void> requestDelegation(String note) =>
      _api.post(ApiPaths.delegationRequest, {'note': note});

  @override
  Future<List<JsonMap>> delegations() async =>
      ((await _api.getMap(ApiPaths.delegations))['items'] as List<dynamic>)
          .cast<JsonMap>();

  @override
  Future<void> deleteDelegation(String id) =>
      _api.delete(ApiPaths.delegation(id));

  @override
  Future<void> createDelegation({
    required String delegateId,
    String? delegatorId,
    required DateTime startsAt,
    required DateTime endsAt,
  }) => _api.post(ApiPaths.delegations, {
    'delegateId': delegateId,
    'delegatorId': ?delegatorId,
    'startsAt': startsAt.toUtc().toIso8601String(),
    'endsAt': endsAt.toUtc().toIso8601String(),
  });

  @override
  Future<List<JsonMap>> contacts() async =>
      ((await _api.getMap(ApiPaths.contacts))['items'] as List<dynamic>)
          .cast<JsonMap>();

  @override
  Future<List<JsonMap>> users() async =>
      (await _api.getMap(ApiPaths.users)).list('items');

  @override
  Future<JsonMap> auditPage({required int page, String? document}) =>
      _api.getMap(ApiPaths.auditLog(page: page, document: document));

  @override
  Future<List<JsonMap>> myActivity() async =>
      (await _api.getMap(ApiPaths.myAudit)).list('items');
}
