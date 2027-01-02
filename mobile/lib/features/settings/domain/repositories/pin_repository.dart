import 'package:flow_mobile/features/settings/domain/entities/pin.dart';

/// The account's own sign-in PIN: whether one is set, setting the first one,
/// and changing it.
///
/// The server proves the password before the first PIN is stored and the
/// current PIN before a change, so a stolen session cannot set one.
abstract interface class PinRepository {
  Future<PinStatus> status();

  Future<void> setPin(String password, String pin);

  Future<void> changePin(String currentPin, String pin);
}
