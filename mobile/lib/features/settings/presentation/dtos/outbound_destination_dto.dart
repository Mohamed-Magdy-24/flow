import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

/// The registry's word on one address Flow may call. Pending and revoked
/// mean Flow makes no call to it; only approved may be dialled.
enum DestinationStatus {
  pending('pending', 'destinations.statusKind.pending', Tone.warning),
  approved('approved', 'destinations.statusKind.approved', Tone.success),
  revoked('revoked', 'destinations.statusKind.revoked', Tone.danger);

  const DestinationStatus(this.wire, this.labelKey, this.tone);

  final String wire;
  final String labelKey;
  final Tone tone;

  bool get canCall => this == DestinationStatus.approved;

  /// The plain reason a call is blocked, or null when it may go ahead.
  String? get blockedReasonKey => switch (this) {
    DestinationStatus.pending => 'destinations.pendingReason',
    DestinationStatus.revoked => 'destinations.revokedReason',
    DestinationStatus.approved => null,
  };

  static DestinationStatus? fromWire(Object? value) {
    for (final status in DestinationStatus.values) {
      if (status.wire == value) return status;
    }
    return null;
  }
}

/// What a destination is asked for.
enum DestinationPurpose {
  odataSource('odata_source', 'destinations.purposeKind.odata_source'),
  integrationEndpoint(
    'integration_endpoint',
    'destinations.purposeKind.integration_endpoint',
  ),
  automationWebhook(
    'automation_webhook',
    'destinations.purposeKind.automation_webhook',
  ),
  manual('manual', 'destinations.purposeKind.manual');

  const DestinationPurpose(this.wire, this.labelKey);

  final String wire;
  final String labelKey;

  static DestinationPurpose fromWire(Object? value) {
    for (final purpose in DestinationPurpose.values) {
      if (purpose.wire == value) return purpose;
    }
    return DestinationPurpose.manual;
  }
}

/// One registry row: an exact scheme/host/port/base path and its state.
/// Built once from the payload; widgets never read the raw map.
class OutboundDestinationDto {
  const OutboundDestinationDto({
    required this.id,
    required this.label,
    required this.allowPrivate,
    required this.purpose,
    required this.note,
    required this.requestedByName,
    required this.status,
  });

  final String id;
  final String label;
  final bool allowPrivate;
  final DestinationPurpose purpose;
  final String? note;
  final String? requestedByName;
  final DestinationStatus status;

  /// Null when the payload is not a row this screen can judge.
  static OutboundDestinationDto? fromPayload(SettingsPayload payload) {
    final status = DestinationStatus.fromWire(payload.value('status'));
    final id = payload.string('id');
    final label = payload.string('label');
    if (status == null || id == null || label == null) return null;
    return OutboundDestinationDto(
      id: id,
      label: label,
      allowPrivate: payload.value('allowPrivate') == true,
      purpose: DestinationPurpose.fromWire(payload.value('purpose')),
      note: payload.string('note'),
      requestedByName: payload.string('requestedByName'),
      status: status,
    );
  }
}
