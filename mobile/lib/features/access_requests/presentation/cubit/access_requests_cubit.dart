import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/access_requests/domain/repositories/access_request_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// What the approver screen shows: the requests, the options and whether this approver may grant roles.
class ApprovalInbox {
  const ApprovalInbox(this.items, this.options, this.canGrantRoles);
  final List<JsonMap> items;
  final AccessOptions options;
  final bool canGrantRoles;
}

class AccessRequestsCubit extends Cubit<ResourceState<ApprovalInbox>> {
  AccessRequestsCubit(this._repo, this._profile, this._notice) : super(const ResourceLoading()) {
    reload();
  }
  final AccessRequestRepository _repo;
  final ProfileRepository _profile;
  final NoticeCubit _notice;

  /// Only the inbox can fail this load; a missing profile just means the approver cannot grant roles.
  Future<void> reload() async {
    emit(const ResourceLoading());
    try {
      final items = await _repo.forApproval();
      final options = await _repo.options();
      var canRoles = false;
      try {
        canRoles = ((await _profile.me())['effective'] as Map?)?['manageUserRoles'] == true;
      } catch (_) {}
      if (!isClosed) emit(ResourceLoaded(ApprovalInbox(items, options, canRoles)));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }

  Future<void> decide(String id, String action, JsonMap body, String okKey) async {
    try {
      await _repo.decide(id, action, body);
      _notice.show(okKey);
      await reload();
    } catch (e) {
      _notice.fail(e);
    }
  }
}
