import 'package:flow_mobile/core/network/account_paths.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/settings/domain/entities/two_factor.dart';
import 'package:flow_mobile/features/settings/domain/repositories/two_factor_repository.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

/// The second-factor routes, read through the same typed payload every other
/// settings repository uses. The paths live in [AccountPaths] beside the
/// other `/me` routes.
class TwoFactorRepositoryImpl implements TwoFactorRepository {
  const TwoFactorRepositoryImpl(this._api);

  final ApiClient _api;

  @override
  Future<TwoFactorStatus> status() async =>
      TwoFactorStatus.fromPayload(
        SettingsPayload(await _api.getDto(AccountPaths.myTotp)),
      );

  @override
  Future<TwoFactorEnrollment> beginEnrollment(String password) async =>
      TwoFactorEnrollment.fromPayload(
        SettingsPayload(
          await _api.postDto(AccountPaths.myTotpEnroll, {'password': password}),
        ),
      );

  @override
  Future<List<String>> confirmEnrollment(String code) async =>
      (await _api.postDto(AccountPaths.myTotpConfirm, {'code': code})).strings(
        'recoveryCodes',
      );

  @override
  Future<void> disable(String password, String code) => _api.post(
    AccountPaths.myTotpDisable,
    {'password': password, 'code': code},
  );

  @override
  Future<List<String>> regenerateRecoveryCodes(String password, String code) async =>
      (await _api.postDto(AccountPaths.myTotpRecoveryCodes, {
        'password': password,
        'code': code,
      })).strings('recoveryCodes');
}
