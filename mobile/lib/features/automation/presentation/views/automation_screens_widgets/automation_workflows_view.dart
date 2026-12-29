import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_cubits.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_workflow_dto.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_top_bar.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_workflows_list.dart';

/// The workflow list, with the web page's actions on every row and the
/// new-workflow form. Reached only with `admin.automations` (the drawer
/// gate), and every route behind it checks the same capability.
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
            ResourceState<WorkflowsData>,
            AutomationWorkflowsViewDto
          >(
            selector: (state) => AutomationWorkflowsViewDto.fromState(
              state,
              strings: t,
              now: DateTime.now(),
            ),
            builder: (context, dto) => AutomationWorkflowsList(t: t, dto: dto),
          ),
    );
  }
}
