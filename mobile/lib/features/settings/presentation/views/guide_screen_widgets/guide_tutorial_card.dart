import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/guide_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_screen_widgets/guide_step_row.dart';

/// The role tutorial: progress across every path the account holds,
/// then each role's steps in order.
class GuideTutorialCard extends StatelessWidget {
  const GuideTutorialCard({
    super.key,
    required this.strings,
    required this.me,
    required this.tutorial,
  });

  final Strings strings;
  final MeAccount me;
  final GuideTutorialDto tutorial;

  @override
  Widget build(BuildContext context) {
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(LucideIcons.route, size: 18, color: Palette.accent),
              const SizedBox(width: Tk.s2),
              Expanded(
                child: Text(
                  strings('guide.tutorial.title'),
                  style: flowText(Tk.tMd, w: FontWeight.w600),
                ),
              ),
              FlowBadge(
                tutorial.progressLabel,
                tone: tutorial.done == tutorial.total
                    ? Tone.success
                    : Tone.info,
              ),
            ],
          ),
          const SizedBox(height: Tk.s2),
          Text(
            strings('guide.tutorial.body'),
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
          const SizedBox(height: Tk.s3),
          ClipRRect(
            borderRadius: BorderRadius.circular(Tk.rPill),
            child: LinearProgressIndicator(
              value: tutorial.fraction,
              minHeight: Tk.s2,
              backgroundColor: Palette.surfaceHover,
              color: Palette.accent,
            ),
          ),
          if (tutorial.complete) ...[
            const SizedBox(height: Tk.s3),
            Text(
              strings('guide.tutorial.completed'),
              style: flowText(Tk.tSm, color: Palette.success, height: 1.5),
            ),
          ],
          for (final path in tutorial.paths) ...[
            const SizedBox(height: Tk.s4),
            Text(path.heading, style: flowText(Tk.tSm, w: FontWeight.w700)),
            for (final step in path.steps)
              GuideStepRow(strings: strings, me: me, step: step),
          ],
        ],
      ),
    );
  }
}
