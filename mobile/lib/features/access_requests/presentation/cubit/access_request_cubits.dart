import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/access_requests/domain/repositories/access_request_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// The account-screen card: the requests this person sent plus what the form offers.
class MyRequests {
  const MyRequests(this.items, this.options);
  final List<JsonMap> items;
  final AccessOptions options;
}

class RequestAccessCubit extends Cubit<ResourceState<MyRequests>> {
  RequestAccessCubit(this._repo, this._notice) : super(const ResourceLoading()) {
    reload();
  }
  final AccessRequestRepository _repo;
  final NoticeCubit _notice;

  Future<void> reload() async {
    emit(const ResourceLoading());
    try {
      final items = await _repo.mine();
      final options = await _repo.options();
      if (!isClosed) emit(ResourceLoaded(MyRequests(items, options)));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }

  Future<void> cancel(String id) async {
    try {
      await _repo.cancel(id);
      _notice.show('req.cancelled');
      await reload();
    } catch (e) {
      _notice.fail(e);
    }
  }

  void sent() {
    _notice.show('req.sent');
    reload();
  }
}

/// The request form. [send] returns true when the server took it.
class AskAccessCubit extends Cubit<bool> {
  AskAccessCubit(this._repo, this._notice) : super(false);
  final AccessRequestRepository _repo;
  final NoticeCubit _notice;

  Future<bool> send({required String reason, required Set<String> roles, required Set<String> types, required Set<String> sites, required Set<String> capabilities}) async {
    emit(true);
    try {
      await _repo.submit(reason: reason.trim(), roles: roles.toList(), types: types.toList(), sites: sites.toList(), capabilities: capabilities.toList());
      return true;
    } catch (e) {
      emit(false);
      _notice.fail(e);
      return false;
    }
  }
}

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
