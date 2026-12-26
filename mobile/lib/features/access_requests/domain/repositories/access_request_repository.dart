import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/core/utils/json.dart';

abstract interface class AccessRequestRepository {
  Future<AccessOptions> options();

  /// The requests this account sent.
  Future<List<PayloadDto>> mine();

  /// The requests waiting for this account to answer, and the answered ones.
  Future<List<PayloadDto>> forApproval();

  Future<void> submit({
    required String reason,
    required List<String> roles,
    required List<String> types,
    required List<String> sites,
    required List<String> capabilities,
  });
  Future<void> cancel(String id);

  /// [action] is approve or reject; [body] carries the final grant or the note.
  Future<void> decide(String id, String action, PayloadDto body);
}
