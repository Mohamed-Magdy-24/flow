import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

/// The account's second factor as the server reports it: on or off, since
/// when, how many recovery codes are left, and whether an enrollment is
/// still waiting for its first code.
class TwoFactorStatus {
  const TwoFactorStatus({
    required this.enabled,
    this.enabledAt,
    this.recoveryCodesLeft = 0,
    this.enrollmentPending = false,
  });

  /// The reading for a server that does not answer the route at all, so the
  /// card can say the feature is unavailable instead of showing nothing.
  const TwoFactorStatus.unavailable()
    : enabled = false,
      enabledAt = null,
      recoveryCodesLeft = 0,
      enrollmentPending = false;

  final bool enabled;
  final DateTime? enabledAt;
  final int recoveryCodesLeft;
  final bool enrollmentPending;

  factory TwoFactorStatus.fromPayload(SettingsPayload payload) =>
      TwoFactorStatus(
        enabled: payload.boolean('enabled'),
        enabledAt: DateTime.tryParse(payload.stringOr('enabledAt'))?.toLocal(),
        recoveryCodesLeft: payload.integer('recoveryCodesLeft') ?? 0,
        enrollmentPending: payload.boolean('enrollmentPending'),
      );
}

/// What starting an enrollment hands back: the secret to type into the
/// authenticator, the otpauth link behind it, and the QR modules to draw
/// (one string per row, `1` for a dark cell).
class TwoFactorEnrollment {
  const TwoFactorEnrollment({
    required this.secret,
    required this.otpauthUri,
    required this.qrModules,
    this.expiresInSeconds = 0,
  });

  final String secret;
  final String otpauthUri;
  final List<String> qrModules;
  final int expiresInSeconds;

  /// Nothing to scan and nothing to type means the answer was not an
  /// enrollment at all.
  bool get isEmpty => secret.isEmpty && qrModules.isEmpty;

  factory TwoFactorEnrollment.fromPayload(SettingsPayload payload) =>
      TwoFactorEnrollment(
        secret: payload.stringOr('secret'),
        otpauthUri: payload.stringOr('otpauthUri'),
        qrModules: payload.strings('qrModules'),
        expiresInSeconds: payload.integer('expiresInSeconds') ?? 0,
      );
}
