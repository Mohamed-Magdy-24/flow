import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_option_dtos.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';

/// Users list. Sites and departments load alongside, each falling back to empty, and are awaited only when a sheet opens.
class UsersCubit extends ResourceCubit<List<SettingsUserDto>> {
  UsersCubit(AdminRepository repo, {required this.includeDisabled})
    : _repo = repo,
      super(
        () async => SettingsUserDto.listFromPayloads(
          await repo.users(includeDisabled: includeDisabled),
        ),
      ) {
    // A failed side list must not block the users list, but it is logged:
    // an empty picker with no trace is indistinguishable from no sites.
    sites = _repo.sites().then(SettingsSiteDto.listFromPayloads).catchError((
      Object e,
      StackTrace st,
    ) {
      FlowErrorLog.swallowed('users:sites', e, st);
      return <SettingsSiteDto>[];
    });
    depts = _repo
        .accessOptions()
        .then(
          (m) => SettingsDepartmentDto.listFromPayloads(m.list('departments')),
        )
        .catchError((Object e, StackTrace st) {
          FlowErrorLog.swallowed('users:departments', e, st);
          return <SettingsDepartmentDto>[];
        });
  }
  final AdminRepository _repo;
  final bool includeDisabled;
  late final Future<List<SettingsSiteDto>> sites;
  late final Future<List<SettingsDepartmentDto>> depts;

  Future<void> createUser(PayloadDto user) => _repo.createUser(user);

  Future<void> setUserRoles(String userId, List<String> roleCodes) =>
      _repo.setUserRoles(userId, roleCodes);

  Future<void> setUserSites(String userId, List<String> siteIds) =>
      _repo.setUserSites(userId, siteIds);

  Future<void> setUserStatus(String userId, {required bool active}) =>
      _repo.setUserStatus(userId, active: active);

  /// Returns the one-time temporary password.
  Future<String?> resetPassword(String userId) => _repo.resetPassword(userId);

  Future<void> endUserSessions(String userId) => _repo.endUserSessions(userId);
}
