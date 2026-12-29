import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/productivity/reports_dtos.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_screen_widgets/guide_target_opener.dart';

/// The setup-assistant card, mirroring the web tools page: ready or
/// percent summary, then every step with its done/pending state. A row
/// with a screen opens that exact screen; a row without one (the first
/// paper, which needs the desk's types) is read-only, never a dead tap.
class SetupChecklistCard extends StatelessWidget {
  const SetupChecklistCard({
    super.key,
    required this.strings,
    required this.checklist,
    required this.me,
  });

  final Strings strings;
  final SetupChecklistDto checklist;
  final MeAccount? me;

  @override
  Widget build(BuildContext context) {
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            strings('productivity.setup'),
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s2),
          Text(
            checklist.summary,
            style: flowText(Tk.tSm, color: Palette.muted),
          ),
          for (final row in checklist.rows) SetupStepRow(row: row, me: me),
        ],
      ),
    );
  }
}

/// One setup step: tick or hollow circle, its title, done/pending, and
/// a chevron only when it really opens its screen.
class SetupStepRow extends StatelessWidget {
  const SetupStepRow({super.key, required this.row, required this.me});

  final SetupStepRowDto row;
  final MeAccount? me;

  @override
  Widget build(BuildContext context) {
    final opens = row.target != null && me != null;
    return Semantics(
      button: true,
      enabled: opens,
      child: InkWell(
        onTap: opens ? () => openGuideTarget(context, row.target, me!) : null,
        child: Padding(
          padding: const EdgeInsets.only(top: Tk.s3),
          child: Row(
            children: [
              Icon(
                row.done ? LucideIcons.circleCheck : LucideIcons.circle,
                size: 18,
                color: row.done ? Palette.success : Palette.muted,
              ),
              const SizedBox(width: Tk.s3),
              Expanded(child: Text(row.title, style: flowText(Tk.tSm))),
              Text(
                row.stateLabel,
                style: flowText(Tk.tXs, color: Palette.muted),
              ),
              if (opens) const Icon(LucideIcons.chevronRight, size: 16),
            ],
          ),
        ),
      ),
    );
  }
}
