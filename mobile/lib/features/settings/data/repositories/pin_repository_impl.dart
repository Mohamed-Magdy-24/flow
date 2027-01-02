import 'package:flow_mobile/core/network/account_paths.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/settings/domain/entities/pin.dart';
import 'package:flow_mobile/features/settings/domain/repositories/pin_repository.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

/// The PIN routes, read through the same typed payload every other settings
/// repository uses. The path lives in [AccountPaths] beside the other `/me`
/// routes.
class PinRepositoryImpl implements PinRepository {
  const PinRepositoryImpl(this._api);

  final ApiClient _api;

  @override
  Future<PinStatus> status() async =>
      PinStatus.fromPayload(SettingsPayload(await _api.getDto(AccountPaths.myPin)));

  @override
  Future<void> setPin(String password, String pin) =>
      _api.post(AccountPaths.myPin, {'password': password, 'pin': pin});

  @override
  Future<void> changePin(String currentPin, String pin) =>
      _api.put(AccountPaths.myPin, {'currentPin': currentPin, 'pin': pin});
}
