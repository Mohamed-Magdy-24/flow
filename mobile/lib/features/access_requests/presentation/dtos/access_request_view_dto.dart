import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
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
/// inbox alike. [request] stays for the grant prefill and the decision
/// calls, which need the payload itself.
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

  factory AccessRequestRowDto.fromPayload(
    PayloadDto request, {
    required AccessOptionsViewDto labels,
    required bool canGrantRoles,
  }) {
    final requester = request.dto('requester');
    final strings = labels.strings;
    final hasTopAsk =
        request.strings('roleCodes').isNotEmpty ||
        request.strings('capabilityKeys').isNotEmpty;
    final decidedByLabel = request.hasValue('decidedByName')
        ? strings('req.decidedBy')
              .replaceAll('{name}', '${request.value('decidedByName')}')
        : null;
    return AccessRequestRowDto(
      request: request,
      id: '${request.value('id')}',
      status: AccessStatusViewDto.fromStatus(
        request.string('status') ?? '',
        strings: strings,
      ),
      isPending:
          AccessRequestStatus.parse(request.string('status')) ==
          AccessRequestStatus.pending,
      reason: '${request.value('reason') ?? ''}',
      askedLabels: labels.askedLabels(request),
      currentLabels: labels.currentLabels(requester),
      requesterName: '${requester.value('fullName') ?? ''}',
      requesterLine:
          '${requester.value('fullName') ?? ''} · ${requester.value('publicId') ?? ''}',
      subtitle: [
        '${requester.value('jobTitle') ?? ''}',
        if (requester.hasValue('departmentId'))
          '${strings.isAr ? requester.value('departmentNameAr') : requester.value('departmentNameEn')}',
        requester.strings('siteCodes').join(', '),
        '${requester.value('email') ?? ''}',
      ].where((x) => x.isNotEmpty).join(' · '),
      needsTop: hasTopAsk && !canGrantRoles,
      decisionNote: request.hasValue('decisionNote')
          ? '${request.value('decisionNote')}'
          : null,
      decidedByLabel: decidedByLabel,
      myHistoryNote: '${request.value('decisionNote') ?? decidedByLabel ?? ''}',
    );
  }

  final PayloadDto request;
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
