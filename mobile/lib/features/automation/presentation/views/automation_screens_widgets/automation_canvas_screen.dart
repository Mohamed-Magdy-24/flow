import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/features/automation/domain/repositories/automation_repository.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_canvas_cubit.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_canvas_view.dart';

/// The workflow canvas screen, with its cubit.
class AutomationCanvasScreen extends StatelessWidget {
  const AutomationCanvasScreen({super.key, required this.workflowId});

  final String workflowId;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) =>
        WorkflowCanvasCubit(context.read<AutomationRepository>(), workflowId),
    child: const AutomationCanvasView(),
  );
}
