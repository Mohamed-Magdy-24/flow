part of '../automation_screens.dart';

class AutomationRunsScreen extends StatelessWidget {
  const AutomationRunsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => RunsCubit(context.read<AutomationRepository>()),
    child: const _RunsView(),
  );
}
