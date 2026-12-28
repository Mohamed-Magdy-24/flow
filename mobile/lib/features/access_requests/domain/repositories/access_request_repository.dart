import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_request.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_request_grant.dart';

abstract interface class AccessRequestRepository {
  Future<AccessOptions> options();

  /// The requests this account sent.
  Future<List<AccessRequest>> mine();

  /// The requests waiting for this account to answer, and the answered ones.
  Future<List<AccessRequest>> forApproval();

  Future<void> submit({
    required String reason,
    required List<String> roles,
    required List<String> types,
    required List<String> sites,
    required List<String> capabilities,
  });
  Future<void> cancel(String id);

  /// [action] is approve or reject; [decision] carries the final grant
  /// or the note.
  Future<void> decide(String id, String action, AccessDecision decision);
}
