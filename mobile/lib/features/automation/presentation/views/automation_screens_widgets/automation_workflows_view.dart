import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_cubits.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_phase.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_workflow_dto.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_top_bar.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_workflow_card.dart';

/// The workflow list. Read-only, and the screen says so.
class AutomationWorkflowsView extends StatelessWidget {
  const AutomationWorkflowsView({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: const AutomationTopBar(),
      body:
          BlocSelector<
            WorkflowsCubit,
            ResourceState<List<PayloadDto>>,
            AutomationWorkflowsViewDto
          >(
            selector: (state) => AutomationWorkflowsViewDto.fromState(
              state,
              strings: t,
              now: DateTime.now(),
            ),
            builder: (context, dto) => ListView(
              padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
              children: [
                const AutomationScreenHead(
                  titleKey: 'automationTitle',
                  subtitleKey: 'automationReadOnlyWorkflows',
                ),
                if (dto.failureLabel case final String message)
                  AutomationMessageCard(message: message),
                if (dto.showEmpty)
                  FlowCard(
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
                          style: flowText(
                            Tk.tXs,
                            color: Palette.muted,
                            height: 1.5,
                          ),
                        ),
                      ],
                    ),
                  ),
                for (final workflow in dto.rows) ...[
                  FlowCard(child: AutomationWorkflowCard(workflow: workflow)),
                  const SizedBox(height: Tk.s3),
                ],
                if (dto.phase == AutomationPhase.loading)
                  FlowLoadingView(size: 64, inCard: true),
              ],
            ),
          ),
    );
  }
}
