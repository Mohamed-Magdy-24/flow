import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/access_requests/domain/repositories/access_request_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// What the approver screen shows: the requests, the options and whether this approver may grant roles.
class ApprovalInbox {
  const ApprovalInbox(this.items, this.options, this.canGrantRoles);
  final List<PayloadDto> items;
  final AccessOptions options;
  final bool canGrantRoles;
}

class AccessRequestsCubit extends ResourceCubit<ApprovalInbox> {
  AccessRequestsCubit(
    AccessRequestRepository repo,
    ProfileRepository profile,
    this._notice,
  ) : _repo = repo,
      super(() => _load(repo, profile));
  final AccessRequestRepository _repo;
  final NoticeCubit _notice;

  /// Only the inbox can fail this load; a missing profile just means the approver cannot grant roles.
  static Future<ApprovalInbox> _load(
    AccessRequestRepository repo,
    ProfileRepository profile,
  ) async {
    final items = await repo.forApproval();
    final options = await repo.options();
    var canRoles = false;
    try {
      canRoles =
          ((await profile.me())['effective'] as Map?)?['manageUserRoles'] ==
          true;
    } catch (e, st) {
      FlowErrorLog.swallowed('accessRequests:profile', e, st);
    }
    return ApprovalInbox(items, options, canRoles);
  }

  Future<void> decide(
    String id,
    String action,
    PayloadDto body,
    String okKey,
  ) async {
    try {
      await _repo.decide(id, action, body);
      _notice.show(okKey);
      await reload();
    } catch (e) {
      _notice.fail(e);
    }
  }
}
