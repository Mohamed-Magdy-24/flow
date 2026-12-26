import 'package:flow_mobile/core/utils/json.dart';

/// Staff directory, announcements, delegations and the audit trails.
abstract interface class CollaborationRepository {
  Future<List<JsonMap>> directory();

  /// Sends an announcement; returns how many people got it.
  Future<int> announce(String title, String body);
  Future<void> requestDelegation(String note);

  Future<List<JsonMap>> delegations();
  Future<void> deleteDelegation(String id);
  Future<void> createDelegation({
    required String delegateId,
    String? delegatorId,
    required DateTime startsAt,
    required DateTime endsAt,
  });
  Future<List<JsonMap>> contacts();
  Future<List<JsonMap>> users();

  Future<JsonMap> auditPage({required int page, String? document});
  Future<List<JsonMap>> myActivity();
}
