import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/features/automation/domain/repositories/automation_repository.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_cubits.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_run_view.dart';

/// One run's screen, with its cubit.
class AutomationRunScreen extends StatelessWidget {
  const AutomationRunScreen({super.key, required this.runId});

  final String runId;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) =>
        RunDetailCubit(context.read<AutomationRepository>(), runId),
    child: const AutomationRunView(),
  );
}
