import 'package:flow_mobile/features/settings/domain/entities/two_factor.dart';

/// The account's own second factor: its status, enrollment, turning it off
/// and fresh recovery codes.
///
/// Every write proves the account's password (and a current code) on the
/// server, so the app only carries them through: a stolen session cannot
/// switch the second factor off.
abstract interface class TwoFactorRepository {
  Future<TwoFactorStatus> status();

  /// Starts an enrollment and answers the secret, the otpauth link and the
  /// QR modules to draw. The password is proved first.
  Future<TwoFactorEnrollment> beginEnrollment(String password);

  /// Confirms the pending secret with a code from the authenticator and
  /// answers the recovery codes, which the server shows only once.
  Future<List<String>> confirmEnrollment(String code);

  Future<void> disable(String password, String code);

  /// Replaces every recovery code and answers the new set, shown once.
  Future<List<String>> regenerateRecoveryCodes(String password, String code);
}
