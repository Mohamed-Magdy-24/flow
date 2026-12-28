import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_workflow_dto.dart';

/// One workflow: its name, state, version and trigger, the counts that
/// need attention, and the actions its state allows — the web row's
/// buttons, in the same order of emphasis.
class AutomationWorkflowCard extends StatelessWidget {
  const AutomationWorkflowCard({
    super.key,
    required this.workflow,
    required this.onOpen,
    required this.onEdit,
    required this.onPublish,
    required this.onPause,
    required this.onResume,
    required this.onArchive,
  });

  final AutomationWorkflowCardDto workflow;
  final VoidCallback onOpen;
  final VoidCallback onEdit;
  final VoidCallback onPublish;
  final VoidCallback onPause;
  final VoidCallback onResume;
  final VoidCallback onArchive;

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
      const SizedBox(height: Tk.s2),
      Wrap(
        spacing: Tk.s2,
        runSpacing: Tk.s2,
        children: [
          FilledButton(
            onPressed: workflow.actionsEnabled ? onOpen : null,
            child: Text(workflow.openLabel),
          ),
          TextButton(
            onPressed: workflow.actionsEnabled ? onEdit : null,
            child: Text(workflow.editLabel),
          ),
          if (workflow.canPublish)
            FilledButton(
              onPressed: workflow.actionsEnabled ? onPublish : null,
              child: Text(workflow.publishLabel),
            ),
          if (workflow.canPause)
            TextButton(
              onPressed: workflow.actionsEnabled ? onPause : null,
              child: Text(workflow.pauseLabel),
            ),
          if (workflow.canResume)
            FilledButton(
              onPressed: workflow.actionsEnabled ? onResume : null,
              child: Text(workflow.resumeLabel),
            ),
          TextButton(
            onPressed: workflow.actionsEnabled ? onArchive : null,
            child: Text(workflow.archiveLabel),
          ),
        ],
      ),
    ],
  );
}
