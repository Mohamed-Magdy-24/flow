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

  /// The profile decides whether this approver may grant roles, so its
  /// failure fails the load visibly instead of silently demoting the
  /// approver to someone who cannot grant roles.
  static Future<ApprovalInbox> _load(
    AccessRequestRepository repo,
    ProfileRepository profile,
  ) async {
    final items = await repo.forApproval();
    final options = await repo.options();
    final canRoles =
        (await profile.me()).dto('effective').value('manageUserRoles') == true;
    return ApprovalInbox(items, options, canRoles);
  }

  final Set<String> _deciding = {};

  bool isDeciding(String id) => _deciding.contains(id);

  /// Answers one request. A second answer for the same request while the
  /// first is in flight is dropped, so a double tap cannot decide twice;
  /// the server also refuses a request that was already answered.
  Future<bool> decide(
    String id,
    String action,
    PayloadDto body,
    String okKey,
  ) async {
    if (!_deciding.add(id)) return false;
    try {
      await _repo.decide(id, action, body);
      if (!_notice.isClosed) _notice.show(okKey);
      if (!isClosed) await reload();
      return true;
    } catch (e) {
      if (!_notice.isClosed) _notice.fail(e);
      return false;
    } finally {
      _deciding.remove(id);
    }
  }
}
