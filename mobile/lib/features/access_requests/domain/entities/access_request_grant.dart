import 'package:flow_mobile/core/utils/json.dart';

/// The lifecycle states the server reports for an access request. Anything
/// else is [unknown] and must be shown as itself, never as pending.
enum AccessRequestStatus {
  pending,
  approved,
  rejected,
  cancelled,
  unknown;

  static AccessRequestStatus parse(String? status) => switch (status) {
    'pending' => AccessRequestStatus.pending,
    'approved' => AccessRequestStatus.approved,
    'rejected' => AccessRequestStatus.rejected,
    'cancelled' => AccessRequestStatus.cancelled,
    _ => AccessRequestStatus.unknown,
  };
}

/// The final grant an approver is about to send for one request, prefilled
/// from what the requester already holds plus what they asked for.
///
/// An approver who cannot grant roles or capabilities never carries the
/// asked-for roles or capabilities into the payload: their prefill is the
/// requester's current roles only, with empty capabilities, so approving the
/// types and locations they may grant is not refused for grants they never
/// meant to make. Every key is always sent, and an empty role list is never
/// sent — it would replace the requester's roles with none — so a cleared
/// role selection falls back to the current roles, and a requester with no
/// current roles at all cannot be approved from the edit sheet.
class AccessRequestGrant {
  AccessRequestGrant({
    required this.currentRoles,
    required this.roleCodes,
    required this.typeCodes,
    required this.siteIds,
    required this.capabilityKeys,
  });

  factory AccessRequestGrant.prefill(
    PayloadDto request, {
    required bool canGrantRoles,
  }) {
    final requester = request.dto('requester');
    final currentRoles = requester.strings('roleCodes');
    return AccessRequestGrant(
      currentRoles: currentRoles,
      roleCodes: {
        ...currentRoles,
        if (canGrantRoles) ...request.strings('roleCodes'),
      },
      typeCodes: {
        ...requester.strings('typeCodes'),
        ...request.strings('typeCodes'),
      },
      siteIds: {...requester.strings('siteIds'), ...request.strings('siteIds')},
      capabilityKeys: {if (canGrantRoles) ...request.strings('capabilityKeys')},
    );
  }

  /// The roles the requester already holds, before this decision.
  final List<String> currentRoles;
  final Set<String> roleCodes;
  final Set<String> typeCodes;
  final Set<String> siteIds;
  final Set<String> capabilityKeys;

  /// The roles that will be sent: the selection, or the current roles when
  /// the selection was cleared, so the list is never empty by accident.
  List<String> get effectiveRoles =>
      roleCodes.isNotEmpty ? roleCodes.toList() : currentRoles;

  bool get canSubmit => effectiveRoles.isNotEmpty;

  /// The approve body, with every grant key present, or null when there are
  /// no roles to send and the decision must not go out at all.
  PayloadDto? payload({String? note}) {
    if (!canSubmit) return null;
    final trimmed = note?.trim() ?? '';
    return PayloadDto({
      'roleCodes': effectiveRoles,
      'typeCodes': typeCodes.toList(),
      'siteIds': siteIds.toList(),
      'capabilityKeys': capabilityKeys.toList(),
      if (trimmed.isNotEmpty) 'note': trimmed,
    });
  }
}
