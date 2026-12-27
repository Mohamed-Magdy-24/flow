import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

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
  });

  factory PaperProgressDto.fromDocument(PayloadDto doc) {
    final progress = doc.dto('progress');
    final total = progress.integer('total') ?? doc.list('workflowSteps').length;
    final finished =
        doc.string('status') == 'APPROVED' || doc.string('status') == 'PAID';
    final stage =
        progress.integer('stage') ??
        (finished ? total : (doc.integer('currentStep') ?? 0));
    final percent =
        progress.integer('percent') ??
        (total > 0
            ? (((finished ? total : (stage - 1).clamp(0, total)) / total) * 100)
                  .round()
            : 0);
    final quorum = doc.dto('quorum');
    final blocker = doc.dto('blocker');
    final holders = blocker.hasValue('holders')
        ? blocker.list('holders')
        : doc.list('pendingHolders');
    return PaperProgressDto(
      stage: stage,
      total: total,
      percent: percent,
      daysLeft: progress.integer('daysLeft'),
      overdue: progress.boolean('overdue'),
      quorumRequired: quorum.integer('required') ?? 1,
      quorumApproved: quorum.integer('approved') ?? 0,
      holders: holders.map(PaperBlockerDto.fromPayload).toList(),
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

  String quorumLabel(Strings t) =>
      t('quorumApprovers')
          .replaceAll('{approved}', Strings.ltr('$quorumApproved'))
          .replaceAll('{required}', Strings.ltr('$quorumRequired'));
}
