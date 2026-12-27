import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/features/automation/domain/repositories/automation_repository.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_cubits.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_runs_view.dart';

/// The runs screen, with its cubit.
class AutomationRunsScreen extends StatelessWidget {
  const AutomationRunsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => RunsCubit(context.read<AutomationRepository>()),
    child: const AutomationRunsView(),
  );
}
