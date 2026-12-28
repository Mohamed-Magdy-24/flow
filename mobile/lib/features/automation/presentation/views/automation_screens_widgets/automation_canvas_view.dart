import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_canvas_cubit.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_editor_dto.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_canvas_body.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_top_bar.dart';

/// One workflow's canvas, edited as the web WorkflowCanvasPage edits it:
/// add, drag, wire by side, inspector fields, undo/redo, tidy, save as
/// draft, publish — and the test route walking the same drawing.
/// Leaving with unsaved changes asks first, as the web does.
class AutomationCanvasView extends StatelessWidget {
  const AutomationCanvasView({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final cubit = context.read<WorkflowCanvasCubit>();
    return BlocSelector<
      WorkflowCanvasCubit,
      ResourceState<WorkflowCanvasData>,
      AutomationCanvasEditorDto
    >(
      selector: (state) => AutomationCanvasEditorDto.fromData(
        state is ResourceLoaded<WorkflowCanvasData> ? state.data : null,
        strings: t,
      ),
      builder: (context, editor) => PopScope(
        canPop: !editor.dirty,
        onPopInvokedWithResult: (didPop, _) async {
          if (didPop) return;
          final discard = await showDialog<bool>(
            context: context,
            builder: (context) => AlertDialog(
              content: Text(t('canvasDiscard')),
              actions: [
                TextButton(
                  onPressed: () => Navigator.of(context).pop(false),
                  child: Text(t('cancel')),
                ),
                FilledButton(
                  onPressed: () => Navigator.of(context).pop(true),
                  child: Text(t('canvasDelete')),
                ),
              ],
            ),
          );
          if (discard == true && context.mounted) {
            Navigator.of(context).pop();
          }
        },
        child: Scaffold(
          appBar: const AutomationTopBar(),
          body: AutomationCanvasBody(strings: t, cubit: cubit, editor: editor),
        ),
      ),
    );
  }
}
