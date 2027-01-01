import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_branch_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_summary_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_condition_fields.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen_widgets/doc_type_editor_controls.dart';

/// Where a card leads: a subflow's two outcomes, an approval stage's
/// branch on the paper with where each side goes, or the plain
/// next-stage wire. The web draws these wires; the phone picks the
/// same targets from the cards on the board.
class CycleBranchFields extends StatelessWidget {
  const CycleBranchFields({
    super.key,
    required this.strings,
    required this.board,
    required this.node,
    required this.conditionFieldController,
    required this.conditionValueController,
    required this.onEdit,
    required this.onBranchTarget,
    required this.onPlainTarget,
  });

  final Strings strings;
  final CycleBoardDto board;
  final CycleEditorNodeDto node;
  final TextEditingController conditionFieldController;
  final TextEditingController conditionValueController;
  final void Function(void Function(CycleEditorNodeDto)) onEdit;
  final void Function(CycleBranchSide side, String? to) onBranchTarget;
  final ValueChanged<String?> onPlainTarget;

  List<EditorOptionDto> get _targets => [
    EditorOptionDto('', strings('canvas.branchNone')),
    for (final other in board.nodes)
      if (other.id != node.id)
        EditorOptionDto(other.id, board.labelOf(other, strings)),
  ];

  @override
  Widget build(BuildContext context) {
    if (node.isSubflow) {
      return CycleBranchTargets(
        strings: strings,
        node: node,
        board: board,
        targets: _targets,
        onBranchTarget: onBranchTarget,
      );
    }
    if (!node.isApproval) {
      return EditorDropdown(
        label: strings('canvas.leadsTo'),
        value: board.plainTarget(node.id) ?? '',
        options: _targets,
        onPick: (picked) => onPlainTarget(picked.isEmpty ? null : picked),
      );
    }
    final condition = node.condition;
    if (condition == null) {
      // A stage asks a person, not a value: approved goes on, returned goes back to the card the
      // false side names. The plain "leads to" stays for the other cards.
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CycleBranchTargets(
            strings: strings,
            node: node,
            board: board,
            targets: _targets,
            onBranchTarget: onBranchTarget,
            outcome: true,
          ),
          Padding(
            padding: const EdgeInsets.only(top: Tk.s2),
            child: OutlinedButton.icon(
              onPressed: () => onEdit(
                (node) => node.condition = const CycleConditionDto(
                  field: 'amount',
                  op: 'gt',
                  value: '0',
                ),
              ),
              icon: const Icon(LucideIcons.plus, size: 16),
              label: Text(strings('canvas.conditionAdd')),
            ),
          ),
        ],
      );
    }
    return CycleConditionFields(
      strings: strings,
      board: board,
      node: node,
      condition: condition,
      targets: _targets,
      conditionFieldController: conditionFieldController,
      conditionValueController: conditionValueController,
      onEdit: onEdit,
      onBranchTarget: onBranchTarget,
    );
  }
}

/// The two sides of a branch, each picked from the board's cards.
class CycleBranchTargets extends StatelessWidget {
  const CycleBranchTargets({
    super.key,
    required this.strings,
    required this.node,
    required this.board,
    required this.targets,
    required this.onBranchTarget,
    this.outcome = false,
  });

  final Strings strings;
  final CycleEditorNodeDto node;
  final CycleBoardDto board;
  final List<EditorOptionDto> targets;
  final void Function(CycleBranchSide side, String? to) onBranchTarget;

  /// A stage's own outcome: "if approved" and "if returned", rather than a field comparison's sides.
  final bool outcome;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      for (final side in CycleBranchSide.values)
        EditorDropdown(
          label: strings(side.labelKey(isSubflow: node.isSubflow, outcome: outcome)),
          value: board.branchTarget(node.id, side) ?? '',
          options: targets,
          onPick: (picked) =>
              onBranchTarget(side, picked.isEmpty ? null : picked),
        ),
    ],
  );
}
