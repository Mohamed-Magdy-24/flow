import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_dto.dart';

/// One person the paper waits on.
class PaperBlockerDto {
  const PaperBlockerDto({
    required this.name,
    required this.id,
    required this.hasAvatar,
    required this.initials,
  });

  factory PaperBlockerDto.fromPayload(PayloadDto holder) {
    final name = holder.string('name') ?? '';
    return PaperBlockerDto(
      name: name,
      id: holder.string('id'),
      hasAvatar: holder.boolean('hasAvatar'),
      initials: name
          .trim()
          .split(RegExp(r'\s+'))
          .where((part) => part.isNotEmpty)
          .take(2)
          .map((part) => part[0])
          .join(),
    );
  }

  final String name;
  final String? id;
  final bool hasAvatar;
  final String initials;

  bool get canLoadPhoto => hasAvatar && id != null;
}

/// Progress and blocker on the paper itself: stage x/y, percent
/// cleared, days left, and the named people the paper waits on. Reads
/// the server's progress/blocker; older payloads fall back to
/// currentStep/workflowSteps/pendingHolders, never inventing a stage.
class PaperProgressDto {
  const PaperProgressDto({
    required this.stage,
    required this.total,
    required this.percent,
    required this.daysLeft,
    required this.overdue,
    required this.quorumRequired,
    required this.quorumApproved,
    required this.holders,
    this.forecastAt,
    this.forecastSamples = 0,
    this.waitingReason,
    this.waitingReasonBy,
    this.stageView = false,
    this.stageEdit = false,
  });

  factory PaperProgressDto.fromDocument(DocumentRecordDto doc) {
    final progress = doc.progress;
    final total = progress.total ?? doc.workflowStepCount;
    final finished = doc.status == 'APPROVED' || doc.status == 'PAID';
    final stage = progress.stage ?? (finished ? total : (doc.currentStep ?? 0));
    final percent =
        progress.percent ??
        (total > 0
            ? (((finished ? total : (stage - 1).clamp(0, total)) / total) * 100)
                  .round()
            : 0);
    return PaperProgressDto(
      stage: stage,
      total: total,
      percent: percent,
      daysLeft: progress.daysLeft,
      overdue: progress.overdue,
      quorumRequired: doc.quorum.required ?? 1,
      quorumApproved: doc.quorum.approved ?? 0,
      holders: doc.blockerHolders ?? doc.pendingHolders,
      forecastAt: doc.outlook.forecastAt,
      forecastSamples: doc.outlook.forecastSamples,
      waitingReason: doc.outlook.waitingReason,
      waitingReasonBy: doc.outlook.waitingReasonBy,
      stageView: doc.outlook.stageView,
      stageEdit: doc.outlook.stageEdit,
    );
  }

  final int stage;
  final int total;
  final int percent;
  final int? daysLeft;
  final bool overdue;
  final int quorumRequired;
  final int quorumApproved;
  final List<PaperBlockerDto> holders;

  /// Estimated completion (#21); null when this cycle has no decided stage
  /// to estimate from — never an invented date.
  final String? forecastAt;
  final int forecastSamples;

  /// Why the holder says the paper waits (#22).
  final String? waitingReason;
  final String? waitingReasonBy;

  /// What the current stage's permission matrix gives this account (#41).
  final bool stageView;
  final bool stageEdit;

  String? stageAccessLabel(Strings t) => !stageView
      ? null
      : stageEdit
      ? t('stageAccessEdit')
      : t('stageAccessView');

  bool get isEmpty => total == 0;
  double get fraction => percent.clamp(0, 100) / 100;

  String stageLabel(Strings t) => Strings.ltr('${t('stageN')} $stage / $total');

  String? daysLabel(Strings t) {
    final days = daysLeft;
    if (days == null) return null;
    return overdue
        ? t('approvals.overdue')
              .replaceAll('{age}', Strings.ltr('${days.abs()}d'))
        : t('approvals.dueIn').replaceAll('{age}', Strings.ltr('${days}d'));
  }

  String? forecastLabel(Strings t) {
    final at = forecastAt;
    if (at == null) return null;
    final when = DateTime.tryParse(at)?.toLocal();
    if (when == null) return null;
    final date =
        '${when.year}-${when.month.toString().padLeft(2, '0')}-${when.day.toString().padLeft(2, '0')} '
        '${when.hour.toString().padLeft(2, '0')}:${when.minute.toString().padLeft(2, '0')}';
    return '${t('flow.forecast')} ${Strings.ltr(date)} · '
        '${t('flow.forecastBasis').replaceAll('{samples}', Strings.ltr('$forecastSamples'))}';
  }

  String? waitingReasonLabel(Strings t) {
    final reason = waitingReason;
    if (reason == null || reason.isEmpty) return null;
    final by = waitingReasonBy;
    return '${t('flow.waitingReason')}: $reason'
        '${by == null || by.isEmpty ? '' : ' ${t('flow.waitingReasonBy').replaceAll('{name}', by)}'}';
  }

  String quorumLabel(Strings t) =>
      t('quorumApprovers')
          .replaceAll('{approved}', Strings.ltr('$quorumApproved'))
          .replaceAll('{required}', Strings.ltr('$quorumRequired'));
}
