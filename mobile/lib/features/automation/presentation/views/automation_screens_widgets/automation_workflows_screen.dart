import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/features/automation/domain/repositories/automation_repository.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_cubits.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_workflows_view.dart';

/// The workflows screen, with its cubit.
class AutomationWorkflowsScreen extends StatelessWidget {
  const AutomationWorkflowsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => WorkflowsCubit(context.read<AutomationRepository>()),
    child: const AutomationWorkflowsView(),
  );
}
