import 'package:flow_mobile/core/utils/json.dart';

/// Staff directory, announcements, delegations and the audit trails.
abstract interface class CollaborationRepository {
  Future<List<PayloadDto>> directory();

  /// Sends an announcement; returns how many people got it.
  Future<int> announce(String title, String body);
  Future<void> requestDelegation(String note);

  Future<List<PayloadDto>> delegations();
  Future<void> deleteDelegation(String id);
  Future<void> createDelegation({
    required String delegateId,
    String? delegatorId,
    required DateTime startsAt,
    required DateTime endsAt,
  });
  Future<List<PayloadDto>> contacts();
  Future<List<PayloadDto>> users();

  Future<PayloadDto> auditPage({required int page, String? document});
  Future<List<PayloadDto>> myActivity();
}
