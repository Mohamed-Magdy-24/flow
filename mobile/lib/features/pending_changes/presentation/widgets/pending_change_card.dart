import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';
import 'package:flow_mobile/features/pending_changes/presentation/widgets/pending_diff_list.dart';

Tone _statusTone(PendingChangeStatus status) => switch (status) {
  PendingChangeStatus.pending => Tone.warning,
  PendingChangeStatus.approved => Tone.success,
  PendingChangeStatus.rejected => Tone.danger,
  PendingChangeStatus.conflict => Tone.danger,
  PendingChangeStatus.cancelled => Tone.neutral,
  PendingChangeStatus.unknown => Tone.neutral,
};

/// One proposal in the queue: who made it, why it waits, the diff, the decision.
class PendingChangeCard extends StatelessWidget {
  const PendingChangeCard({
    super.key,
    required this.strings,
    required this.change,
    required this.mine,
    required this.busy,
    required this.onDecide,
  });

  final Strings strings;
  final PendingChange change;
  final bool mine;
  final bool busy;
  final void Function(PendingChange, PendingDecision) onDecide;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          PendingChangeBadges(strings: t, change: change),
          if (change.makerName.isNotEmpty) ...[
            const SizedBox(height: Tk.s2),
            Text(
              '${t('pendingChanges.proposedBy')} ${change.makerName}'
              '${change.checkerName.isEmpty ? '' : ' · ${t('pendingChanges.checkedBy')} ${change.checkerName}'}',
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
          ],
          if (change.reasons.isNotEmpty) ...[
            const SizedBox(height: Tk.s3),
            PendingChangeReasons(strings: t, reasons: change.reasons),
          ],
          const SizedBox(height: Tk.s3),
          Text(
            t('pendingChanges.diff'),
            style: flowText(Tk.tXs, w: FontWeight.w600, color: Palette.muted),
          ),
          const SizedBox(height: Tk.s2),
          PendingDiffList(strings: t, diff: change.diff),
          if (change.decisionNote.isNotEmpty) ...[
            const SizedBox(height: Tk.s2),
            Text(
              '${t('pendingChanges.decisionNote')}: ${change.decisionNote}',
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
          ],
          if (change.waiting) ...[
            const SizedBox(height: Tk.s3),
            PendingDecisionButtons(
              strings: t,
              change: change,
              mine: mine,
              busy: busy,
              onDecide: onDecide,
            ),
          ],
        ],
      ),
    );
  }
}

/// The proposal kind and every warning badge it carries.
class PendingChangeBadges extends StatelessWidget {
  const PendingChangeBadges({
    super.key,
    required this.strings,
    required this.change,
  });

  final Strings strings;
  final PendingChange change;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return Wrap(
      spacing: Tk.s2,
      runSpacing: Tk.s2,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        Text(
          t(change.kind.labelKey),
          style: flowText(Tk.tMd, w: FontWeight.w600),
        ),
        FlowBadge(t(change.status.labelKey), tone: _statusTone(change.status)),
        if (change.classification.isNotEmpty)
          FlowBadge(t(change.classificationKey), tone: Tone.info),
        if (change.selfBenefit)
          FlowBadge(t('pendingChanges.selfBenefit'), tone: Tone.danger),
        if (change.lockoutRisk)
          FlowBadge(t('pendingChanges.lockoutRisk'), tone: Tone.danger),
      ],
    );
  }
}

/// Why the proposal waits, one reason per line.
class PendingChangeReasons extends StatelessWidget {
  const PendingChangeReasons({
    super.key,
    required this.strings,
    required this.reasons,
  });

  final Strings strings;
  final List<String> reasons;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          strings('pendingChanges.reasons'),
          style: flowText(Tk.tXs, w: FontWeight.w600, color: Palette.muted),
        ),
        for (final reason in reasons)
          Text('• $reason', style: flowText(Tk.tSm)),
      ],
    );
  }
}

/// The decision on a waiting proposal: its maker may cancel it,
/// anyone else approves or rejects it.
class PendingDecisionButtons extends StatelessWidget {
  const PendingDecisionButtons({
    super.key,
    required this.strings,
    required this.change,
    required this.mine,
    required this.busy,
    required this.onDecide,
  });

  final Strings strings;
  final PendingChange change;
  final bool mine;
  final bool busy;
  final void Function(PendingChange, PendingDecision) onDecide;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return Row(
      children: [
        if (mine)
          OutlinedButton(
            onPressed: busy
                ? null
                : () => onDecide(change, PendingDecision.cancel),
            child: Text(t('pendingChanges.cancelMine')),
          )
        else ...[
          FilledButton(
            onPressed: busy
                ? null
                : () => onDecide(change, PendingDecision.approve),
            child: Text(t('pendingChanges.approve')),
          ),
          const SizedBox(width: Tk.s2),
          OutlinedButton(
            onPressed: busy
                ? null
                : () => onDecide(change, PendingDecision.reject),
            child: Text(t('pendingChanges.reject')),
          ),
        ],
      ],
    );
  }
}
