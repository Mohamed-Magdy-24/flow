import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_summary_dto.dart';

/// One cycle on the list: its name, its code and stage count under
/// it, and the older-version stamp the web list shows for a cycle no
/// type runs any more.
class CycleSummaryCard extends StatelessWidget {
  const CycleSummaryCard({
    super.key,
    required this.strings,
    required this.cycle,
    required this.onTap,
  });

  final Strings strings;
  final CycleSummaryDto cycle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s3),
    child: FlowCard(
      onTap: onTap,
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  cycle.titleFor(strings.isAr),
                  style: flowText(Tk.tMd, w: FontWeight.w600),
                ),
                const SizedBox(height: Tk.s1),
                Text(
                  '${cycle.code} · ${cycle.stageCountLabel(strings)}',
                  style: flowText(Tk.tXs, color: Palette.muted),
                ),
              ],
            ),
          ),
          if (!cycle.inUse) ...[
            const SizedBox(width: Tk.s3),
            FlowBadge(strings('canvas.superseded')),
          ],
          const SizedBox(width: Tk.s2),
          Icon(
            strings.isAr ? LucideIcons.chevronLeft : LucideIcons.chevronRight,
            size: 16,
            color: Palette.subtle,
          ),
        ],
      ),
    ),
  );
}
