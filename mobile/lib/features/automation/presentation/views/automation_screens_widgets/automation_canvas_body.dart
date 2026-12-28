import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/core/widgets/flow_actions.dart';
import 'package:flow_mobile/features/automation/domain/automation_canvas_editing.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_canvas_cubit.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_dto.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_editor_dto.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_labels.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_phase.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_canvas_links.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_canvas_panels.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_canvas_toolbar.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_top_bar.dart';

/// The canvas page under its top bar: heading, tools, issues, board,
/// inspector, links and test route.
class AutomationCanvasBody extends StatelessWidget {
  const AutomationCanvasBody({
    super.key,
    required this.strings,
    required this.cubit,
    required this.editor,
  });

  final Strings strings;
  final WorkflowCanvasCubit cubit;
  final AutomationCanvasEditorDto editor;

  Future<void> _save(BuildContext context, {required bool publish}) async {
    final t = strings;
    try {
      final saved = publish ? await cubit.publish() : await cubit.save();
      if (!context.mounted) return;
      gToast(
        context,
        publish
            ? t('automationCanvasPublishedVersion')
                  .replaceAll('{version}', saved.versionNo)
            : saved.issues.isEmpty
            ? t('canvasSaved')
            : t('automationCanvasRefusedCount')
                  .replaceAll('{count}', '${saved.issues.length}'),
      );
    } catch (e) {
      if (context.mounted) gToast(context, failureText(t, e));
    }
  }

  void _select(BuildContext context, String nodeId) {
    final result = cubit.select(nodeId);
    if (result?.refusal case final refusal?) {
      final side = automationCanvasSideLabel(strings, result?.side) ?? '';
      gToast(
        context,
        refusal == AutomationConnectRefusal.sideTaken
            ? strings('canvasSideTaken').replaceAll('{side}', side)
            : strings('canvasBranchFull'),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return BlocSelector<
      WorkflowCanvasCubit,
      ResourceState<WorkflowCanvasData>,
      AutomationCanvasViewDto
    >(
      selector: (state) => AutomationCanvasViewDto.fromState(state, strings: t),
      builder: (context, dto) => ListView(
        padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
        children: [
          AutomationCanvasHeading(dto: dto),
          const SizedBox(height: Tk.s4),
          if (dto.failureLabel case final String message)
            AutomationMessageCard(message: message),
          if (dto.optionsFailureLabel case final String message) ...[
            const SizedBox(height: Tk.s4),
            AutomationMessageCard(message: message),
          ],
          if (dto.phase == AutomationPhase.loading)
            FlowLoadingView(size: 64, inCard: true),
          if (dto.phase == AutomationPhase.ready) ...[
            AutomationCanvasToolbar(
              strings: t,
              dto: editor,
              onAdd: (kind) => cubit.addNode(
                kind,
                labelEn: automationCanvasKindLabel(const Strings('en'), kind),
                labelAr: automationCanvasKindLabel(const Strings('ar'), kind),
              ),
              onUndo: cubit.undo,
              onRedo: cubit.redo,
              onTidy: cubit.tidy,
              onSave: () => _save(context, publish: false),
              onPublish: () => _save(context, publish: true),
              onCancelConnect: cubit.cancelConnect,
            ),
            const SizedBox(height: Tk.s4),
            if (editor.issueLines.isNotEmpty) ...[
              AutomationCanvasIssues(strings: t, lines: editor.issueLines),
              const SizedBox(height: Tk.s3),
            ],
            if (dto.showEmpty) AutomationMessageCard(message: dto.emptyLabel),
            if (dto.showBoard)
              AutomationCanvasBoardPanel(
                strings: t,
                cubit: cubit,
                dto: dto,
                editor: editor,
                onSelect: (id) => _select(context, id),
              ),
          ],
        ],
      ),
    );
  }
}
