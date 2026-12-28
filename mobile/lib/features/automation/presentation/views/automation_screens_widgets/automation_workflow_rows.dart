import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_workflow_dto.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_workflow_card.dart';

/// The workflow rows under the screen head: one card per workflow with
/// its state-gated actions, or the empty card when there are none yet.
class AutomationWorkflowRows extends StatelessWidget {
  const AutomationWorkflowRows({
    super.key,
    required this.t,
    required this.dto,
    required this.onEdit,
    required this.onPublish,
    required this.onPause,
    required this.onResume,
    required this.onArchive,
  });

  final Strings t;
  final AutomationWorkflowsViewDto dto;
  final ValueChanged<AutomationWorkflowCardDto> onEdit;
  final ValueChanged<AutomationWorkflowCardDto> onPublish;
  final ValueChanged<AutomationWorkflowCardDto> onPause;
  final ValueChanged<AutomationWorkflowCardDto> onResume;
  final ValueChanged<AutomationWorkflowCardDto> onArchive;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (dto.showEmpty) AutomationWorkflowsEmptyCard(t: t),
        for (final workflow in dto.rows) ...[
          FlowCard(
            child: AutomationWorkflowCard(
              workflow: workflow,
              onOpen: () => context.pushNamed(
                FlowRoute.automationCanvas.name,
                pathParameters: {'id': workflow.id},
              ),
              onEdit: () => onEdit(workflow),
              onPublish: () => onPublish(workflow),
              onPause: () => onPause(workflow),
              onResume: () => onResume(workflow),
              onArchive: () => onArchive(workflow),
            ),
          ),
          const SizedBox(height: Tk.s3),
        ],
      ],
    );
  }
}

/// Shown before the first workflow exists: what the list will hold.
class AutomationWorkflowsEmptyCard extends StatelessWidget {
  const AutomationWorkflowsEmptyCard({super.key, required this.t});

  final Strings t;

  @override
  Widget build(BuildContext context) {
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            t('automationWorkflowsEmpty'),
            style: flowText(Tk.tSm, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s2),
          Text(
            t('automationWorkflowsEmptyBody'),
            style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
          ),
        ],
      ),
    );
  }
}
