import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/confirm_dialog.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/core/widgets/flow_actions.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_cubits.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_phase.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_workflow_dto.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_top_bar.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_workflow_form_sheet.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_workflow_rows.dart';

/// The workflow list: head, the new-workflow action, the failure card
/// and the rows with the web page's actions.
class AutomationWorkflowsList extends StatelessWidget {
  const AutomationWorkflowsList({super.key, required this.t, required this.dto});

  final Strings t;
  final AutomationWorkflowsViewDto dto;

  Future<void> _openForm(
    BuildContext context, [
    AutomationWorkflowCardDto? workflow,
  ]) async {
    final cubit = context.read<WorkflowsCubit>();
    final ok = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Palette.surface,
      builder: (_) =>
          AutomationWorkflowFormSheet(cubit: cubit, workflow: workflow),
    );
    if (ok == true) cubit.reload();
  }

  Future<void> _act(
    BuildContext context,
    Future<void> Function() action,
    String successKey,
  ) async {
    try {
      await action();
      if (context.mounted) gToast(context, t(successKey));
    } catch (e) {
      if (context.mounted) gToast(context, failureText(t, e));
    }
  }

  Future<void> _archive(
    BuildContext context,
    AutomationWorkflowCardDto workflow,
  ) async {
    final cubit = context.read<WorkflowsCubit>();
    final ok = await confirmDialog(
      context,
      t,
      icon: LucideIcons.archive,
      title: workflow.archiveLabel,
      body: workflow.name,
      danger: true,
    );
    if (!ok || !context.mounted) return;
    await _act(
      context,
      () => cubit.archive(workflow.id),
      'automationWorkflowsArchived',
    );
  }

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<WorkflowsCubit>();
    return ListView(
      padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
      children: [
        const AutomationScreenHead(
          titleKey: 'automationTitle',
          subtitleKey: 'automationWorkflowsSubtitle',
        ),
        AutomationWorkflowsNewAction(
          label: dto.newLabel,
          onPressed: () => _openForm(context),
        ),
        const SizedBox(height: Tk.s4),
        if (dto.failureLabel case final String message)
          AutomationMessageCard(message: message),
        AutomationWorkflowRows(
          t: t,
          dto: dto,
          onEdit: (workflow) => _openForm(context, workflow),
          onPublish: (workflow) => _act(
            context,
            () => cubit.publish(workflow.id),
            'automationWorkflowsPublished',
          ),
          onPause: (workflow) => _act(
            context,
            () => cubit.pause(workflow.id),
            'automationWorkflowsPaused',
          ),
          onResume: (workflow) => _act(
            context,
            () => cubit.resume(workflow.id),
            'automationWorkflowsResumed',
          ),
          onArchive: (workflow) => _archive(context, workflow),
        ),
        if (dto.phase == AutomationPhase.loading)
          FlowLoadingView(size: 64, inCard: true),
      ],
    );
  }
}

/// The button that opens a blank workflow form.
class AutomationWorkflowsNewAction extends StatelessWidget {
  const AutomationWorkflowsNewAction({
    super.key,
    required this.label,
    required this.onPressed,
  });

  final String label;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => Align(
    alignment: AlignmentDirectional.centerStart,
    child: FilledButton(onPressed: onPressed, child: Text(label)),
  );
}
