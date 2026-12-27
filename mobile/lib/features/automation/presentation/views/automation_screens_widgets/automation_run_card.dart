import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_run_dto.dart';

/// One run: its state, when it started, which workflow, and why it stopped
/// when it did.
class AutomationRunCard extends StatelessWidget {
  const AutomationRunCard({super.key, required this.run});

  final AutomationRunCardDto run;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Row(
        children: [
          FlowBadge(run.statusLabel, tone: run.statusTone),
          const Spacer(),
          Text(run.whenLabel, style: flowText(Tk.tXs, color: Palette.muted)),
        ],
      ),
      const SizedBox(height: Tk.s2),
      Text(run.name, style: flowText(Tk.tMd, w: FontWeight.w600)),
      const SizedBox(height: Tk.s1),
      Text(run.metaLine, style: flowText(Tk.tXs, color: Palette.muted)),
      if (run.whyLabel.isNotEmpty) ...[
        const SizedBox(height: Tk.s2),
        Text(
          run.whyLabel,
          style: flowText(Tk.tXs, color: Palette.danger, height: 1.4),
        ),
      ],
    ],
  );
}
