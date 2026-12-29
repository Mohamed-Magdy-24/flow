import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_branch_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_summary_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_branch_fields.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/doc_type_editor_controls.dart';

/// A stage's branch on the paper: the field, comparison and value it
/// tests, where each side leads, and removing the branch.
class CycleConditionFields extends StatelessWidget {
  const CycleConditionFields({
    super.key,
    required this.strings,
    required this.board,
    required this.node,
    required this.condition,
    required this.targets,
    required this.conditionFieldController,
    required this.conditionValueController,
    required this.onEdit,
    required this.onBranchTarget,
  });

  final Strings strings;
  final CycleBoardDto board;
  final CycleEditorNodeDto node;
  final CycleConditionDto condition;
  final List<EditorOptionDto> targets;
  final TextEditingController conditionFieldController;
  final TextEditingController conditionValueController;
  final void Function(void Function(CycleEditorNodeDto)) onEdit;
  final void Function(CycleBranchSide side, String? to) onBranchTarget;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: Tk.s4, bottom: Tk.s1),
          child: Text(
            strings('canvas.condition'),
            style: flowText(Tk.tSm, w: FontWeight.w600),
          ),
        ),
        FlowField(
          label: strings('canvas.conditionField'),
          required: true,
          controller: conditionFieldController,
          hint: strings('canvas.conditionFieldHint'),
          onChanged: (text) => onEdit(
            (node) => node.condition = node.condition?.edited(field: text),
          ),
        ),
        EditorDropdown(
          label: strings('canvas.conditionOp'),
          value: CycleConditionDto.ops.contains(condition.op)
              ? condition.op
              : 'gt',
          options: [
            for (final op in CycleConditionDto.ops)
              EditorOptionDto(op, strings('canvas.op.$op')),
          ],
          onPick: (picked) => onEdit(
            (node) => node.condition = node.condition?.edited(op: picked),
          ),
        ),
        FlowField(
          label: strings('canvas.conditionValue'),
          required: true,
          controller: conditionValueController,
          onChanged: (text) => onEdit(
            (node) => node.condition = node.condition?.edited(value: text),
          ),
        ),
        CycleBranchTargets(
          strings: strings,
          node: node,
          board: board,
          targets: targets,
          onBranchTarget: onBranchTarget,
        ),
        OutlinedButton(
          onPressed: () => onEdit((node) => node.condition = null),
          child: Text(strings('canvas.conditionRemove')),
        ),
      ],
    );
  }
}
