import 'package:flow_mobile/features/settings/domain/entities/delegation.dart';
import 'package:flow_mobile/features/settings/domain/entities/staff_directory.dart';

/// Staff directory, announcements, delegations and the audit trails.
abstract interface class CollaborationRepository {
  Future<List<DirectoryPerson>> directory();

  /// Sends an announcement; returns how many people got it.
  Future<int> announce(String title, String body);
  Future<void> requestDelegation(String note);

  Future<List<Delegation>> delegations();
  Future<void> deleteDelegation(String id);
  Future<void> createDelegation({
    required String delegateId,
    String? delegatorId,
    required DateTime startsAt,
    required DateTime endsAt,
  });
  Future<List<DelegationPerson>> contacts();
  Future<List<DelegationPerson>> users();

  Future<AuditPage> auditPage({required int page, String? document});
  Future<List<AuditEntry>> myActivity();
}
