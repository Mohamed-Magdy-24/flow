part of '../automation_screens.dart';

class AutomationRunScreen extends StatelessWidget {
  const AutomationRunScreen({super.key, required this.runId});
  final String runId;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) =>
        RunDetailCubit(context.read<AutomationRepository>(), runId),
    child: const _RunView(),
  );
}
