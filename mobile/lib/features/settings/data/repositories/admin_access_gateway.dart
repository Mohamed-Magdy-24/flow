import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/pending_changes/data/dtos/pending_change_dto.dart';
import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_dtos.dart';

/// The admin repository's access surface: who may sign in, which paper
/// types, locations and departments they may reach, and the capability
/// overrides layered on top. Saves that need a second pair of eyes come
/// back as a pending outcome instead of landing at once.
class AdminAccessGateway {
  const AdminAccessGateway(this._api);
  final ApiClient _api;

  Future<List<SettingsUserDto>> accessUsers() async => [
    for (final row in (await _api.getDto(ApiPaths.accessUsers)).list('items'))
      SettingsUserDto.fromPayload(row),
  ];
  Future<AccessOptionsData> accessOptions() async {
    final options = await _api.getDto(ApiPaths.accessOptions);
    return AccessOptionsData(
      types: [
        for (final type in options.list('types'))
          SettingsTypeOptionDto.fromPayload(SettingsPayload(type)),
      ],
      sites: options.list('sites').map(SiteDto.fromJson).toList(),
      departments: [
        for (final department in options.list('departments'))
          SettingsDepartmentDto.fromPayload(SettingsPayload(department)),
      ],
    );
  }

  Future<PendingOutcome?> saveAccess(
    String userId,
    AccessGrantDraft access,
  ) async => PendingChangeDto.outcome(
    await _api.putDto(ApiPaths.accessUser(userId), access.toPayload()),
  );
  Future<List<CapabilityOverrideDto>> capabilities(String userId) async => [
    for (final row in (await _api.getDto(
      ApiPaths.accessUserCapabilities(userId),
    )).list('overrides'))
      CapabilityOverrideDto.fromPayload(SettingsPayload(row)),
  ];
  Future<PendingOutcome?> saveCapabilities(
    String userId,
    List<CapabilityOverrideDto> overrides,
  ) async => PendingChangeDto.outcome(
    await _api.putDto(ApiPaths.accessUserCapabilities(userId), {
      'overrides': [for (final override in overrides) override.toPayload()],
    }),
  );
  Future<PendingOutcome?> setReadOnly(String userId, bool readOnly) async =>
      PendingChangeDto.outcome(
        await _api.putDto(ApiPaths.accessUserReadOnly(userId), {
          'readOnly': readOnly,
        }),
      );
  Future<List<SettingsUserDto>> users({bool includeDisabled = false}) async => [
    for (final row in (await _api.getDto(
      ApiPaths.userList(includeDisabled: includeDisabled),
    )).list('items'))
      SettingsUserDto.fromPayload(row),
  ];
  Future<void> createUser(NewUserDraft user) async {
    await _api.postDto(ApiPaths.users, user.toPayload());
  }

  Future<void> setUserRoles(String userId, List<String> roleCodes) =>
      _api.put(ApiPaths.userRoles(userId), {'roleCodes': roleCodes});
  Future<void> setUserSites(String userId, List<String> siteIds) =>
      _api.put(ApiPaths.userSites(userId), {'siteIds': siteIds});
  Future<void> setUserStatus(String userId, {required bool active}) =>
      _api.patch(ApiPaths.accessUserStatus(userId), {
        'status': active ? 'active' : 'disabled',
      });
  Future<String?> resetPassword(String userId) async => (await _api.postDto(
    ApiPaths.accessUserPasswordReset(userId),
    {},
  )).string('temporaryPassword');
  Future<void> endUserSessions(String userId) =>
      _api.delete(ApiPaths.accessUserSessions(userId));
}
