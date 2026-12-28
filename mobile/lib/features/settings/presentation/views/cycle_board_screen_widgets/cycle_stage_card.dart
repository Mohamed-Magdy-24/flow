import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_stage_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_other_node_card.dart';

export 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_other_node_card.dart';

/// One stage on the board: who holds it (initials avatar and papers
/// waiting, as the web node shows its owner), what it decides, whether
/// it needs a signature, where a return goes, and each branch. A card
/// the live check flags is bordered red (error) or amber (warning).
class CycleStageCard extends StatelessWidget {
  const CycleStageCard({
    super.key,
    required this.strings,
    required this.stage,
    required this.onEdit,
    this.issueIsError,
    this.workloadCount,
  });

  final Strings strings;
  final CycleStageDto stage;
  final VoidCallback onEdit;

  /// Live-check severity for this card: true red, false amber, null clean.
  final bool? issueIsError;
  final int? workloadCount;

  @override
  Widget build(BuildContext context) => PageIn(
    child: Padding(
      padding: const EdgeInsets.only(bottom: Tk.s3),
      child: CycleIssueBorder(
        issueIsError: issueIsError,
        child: FlowCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  CycleOwnerAvatar(initials: stage.ownerInitials),
                  const SizedBox(width: Tk.s2),
                  Expanded(
                    child: Text(
                      stage.headingFor(strings),
                      style: flowText(Tk.tMd, w: FontWeight.w600),
                    ),
                  ),
                  if (stage.comments.isNotEmpty)
                    FlowBadge(
                      '${strings('canvasNodeComments')} · ${Strings.ltr('${stage.comments.length}')}',
                    ),
                  if (stage.requiresSignature)
                    FlowBadge(
                      strings('cycleNeedsSignature'),
                      tone: Tone.warning,
                    ),
                  RoundIconButton(
                    icon: LucideIcons.pencil,
                    tooltip: strings('common.edit'),
                    onPressed: onEdit,
                  ),
                ],
              ),
              const SizedBox(height: Tk.s1),
              Text(
                stage.detailLabel(strings),
                style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
              ),
              if (workloadCount != null)
                Text(
                  strings('canvasOwnerWorkload')
                      .replaceAll('{count}', Strings.ltr('$workloadCount')),
                  style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
                ),
              if (stage.showsBranches) ...[
                const SizedBox(height: Tk.s3),
                CycleStageBranches(strings: strings, stage: stage),
              ],
              if (stage.hasStagePermissions) ...[
                const SizedBox(height: Tk.s3),
                Text(
                  strings('stagePermissionsTitle'),
                  style: flowText(
                    Tk.tXs,
                    w: FontWeight.w600,
                    color: Palette.muted,
                  ),
                ),
                for (final line in stage.stagePermissionLines(strings))
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(line, style: flowText(Tk.tSm, height: 1.4)),
                  ),
              ],
              if (stage.comments.isNotEmpty) ...[
                const SizedBox(height: Tk.s3),
                Text(
                  strings('canvasNodeComments'),
                  style: flowText(
                    Tk.tXs,
                    w: FontWeight.w600,
                    color: Palette.muted,
                  ),
                ),
                for (final comment in stage.comments)
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(comment, style: flowText(Tk.tSm, height: 1.4)),
                  ),
              ],
            ],
          ),
        ),
      ),
    ),
  );
}

/// The condition or subflow box under a stage, with where each side leads.
class CycleStageBranches extends StatelessWidget {
  const CycleStageBranches({
    super.key,
    required this.strings,
    required this.stage,
  });

  final Strings strings;
  final CycleStageDto stage;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsets.all(Tk.s3),
    decoration: BoxDecoration(
      color: Palette.surfaceHover,
      borderRadius: BorderRadius.circular(Tk.rMd),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          strings(stage.branchBoxTitleKey),
          style: flowText(Tk.tXs, w: FontWeight.w600, color: Palette.muted),
        ),
        const SizedBox(height: Tk.s1),
        if (!stage.isSubflow)
          Text(
            stage.condition!.lineFor(strings),
            style: flowText(Tk.tSm, height: 1.5),
          ),
        const SizedBox(height: Tk.s2),
        for (final branch in stage.branches)
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Text(
              branch.lineFor(strings, isSubflow: stage.isSubflow),
              style: flowText(Tk.tXs, height: 1.4),
            ),
          ),
      ],
    ),
  );
}
