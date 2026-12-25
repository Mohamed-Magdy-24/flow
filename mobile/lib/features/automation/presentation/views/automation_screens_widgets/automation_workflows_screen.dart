part of '../automation_screens.dart';

class AutomationWorkflowsScreen extends StatelessWidget {
  const AutomationWorkflowsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => WorkflowsCubit(context.read<AutomationRepository>()),
    child: const _WorkflowsView(),
  );
}
