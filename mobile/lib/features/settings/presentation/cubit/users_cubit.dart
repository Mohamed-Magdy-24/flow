import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// Users list. Sites and departments load alongside, each falling back to empty, and are awaited only when a sheet opens.
class UsersCubit extends Cubit<ResourceState<List<JsonMap>>> {
  UsersCubit(this._repo, {required this.includeDisabled}) : super(const ResourceLoading()) {
    sites = _repo.sites().catchError((_) => <JsonMap>[]);
    depts = _repo.accessOptions().then((m) => m.list('departments')).catchError((_) => <JsonMap>[]);
    reload();
  }
  final AdminRepository _repo;
  final bool includeDisabled;
  late final Future<List<JsonMap>> sites;
  late final Future<List<JsonMap>> depts;

  Future<void> reload() async {
    emit(const ResourceLoading());
    try {
      final users = await _repo.users(includeDisabled: includeDisabled);
      if (!isClosed) emit(ResourceLoaded(users));
    } catch (e) {
      if (!isClosed) emit(ResourceFailed(Failure.from(e)));
    }
  }

  Future<void> createUser(JsonMap user) => _repo.createUser(user);

  Future<void> setUserRoles(String userId, List<String> roleCodes) => _repo.setUserRoles(userId, roleCodes);

  Future<void> setUserSites(String userId, List<String> siteIds) => _repo.setUserSites(userId, siteIds);

  Future<void> setUserStatus(String userId, {required bool active}) => _repo.setUserStatus(userId, active: active);

  /// Returns the one-time temporary password.
  Future<String?> resetPassword(String userId) => _repo.resetPassword(userId);

  Future<void> endUserSessions(String userId) => _repo.endUserSessions(userId);
}
