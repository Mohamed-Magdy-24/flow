import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_request.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_request_grant.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_options_view_dto.dart';

/// A request status worded and toned for its badge. An unknown status is
/// shown as itself, never dressed up as pending.
class AccessStatusViewDto {
  const AccessStatusViewDto({required this.label, required this.tone});

  factory AccessStatusViewDto.fromStatus(
    String status, {
    required Strings strings,
  }) {
    final (label, tone) = switch (AccessRequestStatus.parse(status)) {
      AccessRequestStatus.approved => (strings('req.approved'), Tone.success),
      AccessRequestStatus.rejected => (strings('req.rejected'), Tone.danger),
      AccessRequestStatus.cancelled => (strings('req.withdrawn'), Tone.neutral),
      AccessRequestStatus.pending => (strings('req.pending'), Tone.warning),
      AccessRequestStatus.unknown => (
        status.isEmpty ? '-' : status,
        Tone.neutral,
      ),
    };
    return AccessStatusViewDto(label: label, tone: tone);
  }

  final String label;
  final Tone tone;
}

/// One access request, display-ready for the account card and the approver
/// inbox alike. [request] stays typed for the grant prefill and the
/// decision calls.
class AccessRequestRowDto {
  const AccessRequestRowDto({
    required this.request,
    required this.id,
    required this.status,
    required this.isPending,
    required this.reason,
    required this.askedLabels,
    required this.currentLabels,
    required this.requesterName,
    required this.requesterLine,
    required this.subtitle,
    required this.needsTop,
    required this.decisionNote,
    required this.decidedByLabel,
    required this.myHistoryNote,
  });

  factory AccessRequestRowDto.fromRequest(
    AccessRequest request, {
    required AccessOptionsViewDto labels,
    required bool canGrantRoles,
  }) {
    final requester = request.requester;
    final strings = labels.strings;
    final hasTopAsk =
        request.roleCodes.isNotEmpty || request.capabilityKeys.isNotEmpty;
    final decidedByLabel = request.decidedByName != null
        ? strings('req.decidedBy')
              .replaceAll('{name}', '${request.decidedByName}')
        : null;
    final department = strings.isAr
        ? requester.departmentNameAr
        : requester.departmentNameEn;
    return AccessRequestRowDto(
      request: request,
      id: request.id,
      status: AccessStatusViewDto.fromStatus(request.status, strings: strings),
      isPending:
          AccessRequestStatus.parse(request.status) ==
          AccessRequestStatus.pending,
      reason: request.reason,
      askedLabels: labels.askedLabels(request),
      currentLabels: labels.currentLabels(requester),
      requesterName: requester.fullName,
      requesterLine: '${requester.fullName} · ${requester.publicId}',
      subtitle: [
        requester.jobTitle,
        ?department,
        requester.siteCodes.join(', '),
        requester.email,
      ].where((x) => x.isNotEmpty).join(' · '),
      needsTop: hasTopAsk && !canGrantRoles,
      decisionNote: request.decisionNote,
      decidedByLabel: decidedByLabel,
      myHistoryNote: request.decisionNote ?? decidedByLabel ?? '',
    );
  }

  final AccessRequest request;
  final String id;
  final AccessStatusViewDto status;
  final bool isPending;
  final String reason;
  final List<String> askedLabels;
  final List<String> currentLabels;
  final String requesterName;
  final String requesterLine;
  final String subtitle;
  final bool needsTop;
  final String? decisionNote;
  final String? decidedByLabel;
  final String myHistoryNote;
}
