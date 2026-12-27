import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_workflow_dto.dart';

/// One workflow: its name, state, version and trigger, and the counts that
/// need attention when there are any.
class AutomationWorkflowCard extends StatelessWidget {
  const AutomationWorkflowCard({super.key, required this.workflow});

  final AutomationWorkflowCardDto workflow;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Row(
        children: [
          Expanded(
            child: Text(
              workflow.name,
              style: flowText(Tk.tMd, w: FontWeight.w600),
            ),
          ),
          FlowBadge(workflow.statusLabel, tone: workflow.statusTone),
        ],
      ),
      const SizedBox(height: Tk.s2),
      Text(workflow.metaLine, style: flowText(Tk.tXs, color: Palette.muted)),
      if (workflow.showCounts) ...[
        const SizedBox(height: Tk.s2),
        Wrap(
          spacing: Tk.s2,
          runSpacing: Tk.s2,
          children: [
            if (workflow.failedLabel case final String label)
              FlowBadge(label, tone: Tone.danger),
            if (workflow.deadLabel case final String label)
              FlowBadge(label, tone: Tone.warning),
          ],
        ),
      ],
    ],
  );
}
