import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

/// The account's sign-in PIN as the server reports it: whether one is set, and
/// until when a lock after repeated wrong attempts keeps sign-in refused.
class PinStatus {
  const PinStatus({required this.enabled, this.lockedUntil});

  /// The reading for a server that does not answer the route at all, so the
  /// card can say the feature is unavailable instead of showing nothing.
  const PinStatus.unavailable() : enabled = false, lockedUntil = null;

  final bool enabled;
  final DateTime? lockedUntil;

  factory PinStatus.fromPayload(SettingsPayload payload) => PinStatus(
    enabled: payload.boolean('enabled'),
    lockedUntil: DateTime.tryParse(payload.stringOr('lockedUntil'))?.toLocal(),
  );
}
