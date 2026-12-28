import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/settings/domain/entities/delegation.dart';
import 'package:flow_mobile/features/settings/domain/entities/staff_directory.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

class CollaborationRepositoryImpl implements CollaborationRepository {
  const CollaborationRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<List<DirectoryPerson>> directory() async => [
    for (final person in (await _api.getDto(ApiPaths.directory)).list('items'))
      DirectoryPerson.fromPayload(SettingsPayload(person)),
  ];

  @override
  Future<int> announce(String title, String body) async {
    final res = await _api.postDto(ApiPaths.announce, {
      'title': title,
      'body': body.isEmpty ? title : body,
    });
    return (res.number('sent'))?.toInt() ?? 0;
  }

  @override
  Future<void> requestDelegation(String note) =>
      _api.post(ApiPaths.delegationRequest, {'note': note});

  @override
  Future<List<Delegation>> delegations() async => [
    for (final delegation in (await _api.getDto(
      ApiPaths.delegations,
    )).list('items'))
      Delegation.fromPayload(SettingsPayload(delegation)),
  ];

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
  Future<List<DelegationPerson>> contacts() async => [
    for (final contact in (await _api.getDto(ApiPaths.contacts)).list('items'))
      DelegationPerson.fromContact(SettingsPayload(contact)),
  ];

  @override
  Future<List<DelegationPerson>> users() async => [
    for (final user in (await _api.getDto(ApiPaths.users)).list('items'))
      DelegationPerson.fromUser(SettingsPayload(user)),
  ];

  @override
  Future<AuditPage> auditPage({required int page, String? document}) async =>
      AuditPage.fromPayload(
        SettingsPayload(
          await _api.getDto(ApiPaths.auditLog(page: page, document: document)),
        ),
      );

  @override
  Future<List<AuditEntry>> myActivity() async => [
    for (final entry in (await _api.getDto(ApiPaths.myAudit)).list('items'))
      AuditEntry.fromPayload(SettingsPayload(entry)),
  ];
}
