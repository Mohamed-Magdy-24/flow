import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_draft.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_summary_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/approval_step_editor.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/doc_type_editor_controls.dart';

/// The approval cycle: every stage in order, then add-stage and the state
/// a finished paper rests in.
class ApprovalStepsCard extends StatelessWidget {
  const ApprovalStepsCard({
    super.key,
    required this.strings,
    required this.draft,
    required this.creating,
    required this.onChanged,
  });

  final Strings strings;
  final DocTypeEditorDraft draft;
  final bool creating;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          strings('docadmin.steps'),
          style: flowText(Tk.tMd, w: FontWeight.w600),
        ),
        if (!creating && draft.inFlight > 0)
          Padding(
            padding: const EdgeInsets.only(top: Tk.s2),
            child: Text(
              strings('docadmin.newCycleNote')
                  .replaceAll('{count}', '${draft.inFlight}'),
              style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
            ),
          ),
        for (var i = 0; i < draft.steps.length; i++)
          ApprovalStepEditor(
            strings: strings,
            draft: draft,
            index: i,
            onChanged: onChanged,
          ),
        const SizedBox(height: Tk.s3),
        AddStageRow(strings: strings, draft: draft, onChanged: onChanged),
      ],
    ),
  );
}

/// Add a stage, beside the terminal-state dropdown when there is room.
class AddStageRow extends StatelessWidget {
  const AddStageRow({
    super.key,
    required this.strings,
    required this.draft,
    required this.onChanged,
  });

  final Strings strings;
  final DocTypeEditorDraft draft;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final addStage = TextButton(
        onPressed: draft.steps.length >= 15
            ? null
            : () {
                draft.steps.add(DocTypeStepDraft(roleCode: 'accounts_manager'));
                onChanged();
              },
        child: Text(strings('docadmin.addStage')),
      );
      final terminal = EditorDropdown(
        label: strings('docadmin.terminal'),
        value: draft.terminal.wire,
        options: [
          for (final state in DocTypeTerminalState.values)
            EditorOptionDto(state.wire, strings(state.labelKey)),
        ],
        onPick: (picked) {
          draft.terminal = DocTypeTerminalState.fromWire(picked);
          onChanged();
        },
      );
      // Stacked when narrow so the dropdown keeps a usable width.
      if (box.maxWidth < 420) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [addStage, terminal],
        );
      }
      return Row(
        children: [
          addStage,
          const SizedBox(width: Tk.s3),
          Expanded(child: terminal),
        ],
      );
    },
  );
}
