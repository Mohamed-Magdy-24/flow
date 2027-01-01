import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_owner_fields.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_editor_options_dto.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:material_ui/material_ui.dart';
/// A subflow's target board, or the holder fields for everything that is not a
/// trigger.
class CycleNodeScopeFields extends StatelessWidget {
  const CycleNodeScopeFields({
    super.key,
    required this.strings,
    required this.board,
    required this.node,
    required this.options,
    required this.onEdit,
  });

  final Strings strings;
  final CycleBoardDto board;
  final CycleEditorNodeDto node;
  final CycleEditorOptionsDto options;
  final void Function(void Function(CycleEditorNodeDto) edit) onEdit;

  @override
  Widget build(BuildContext context) {
    if (node.isSubflow) {
      return CycleSubflowFields(
        strings: strings,
        board: board,
        node: node,
        options: options,
        onEdit: onEdit,
      );
    }
    // A paper card names the paper raised at that point, and says when it came from a call-paper card.
    if (node.isPaper) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CyclePaperFields(
            strings: strings,
            node: node,
            options: options,
            onEdit: onEdit,
          ),
          if (node.unusedSide != null)
            Padding(
              padding: const EdgeInsets.only(top: Tk.s2),
              child: Text(strings('canvas.paperUnusedSide'), style: Theme.of(context).textTheme.bodySmall),
            ),
        ],
      );
    }
    if (node.isTrigger) {
      return CyclePaperFields(
        strings: strings,
        node: node,
        options: options,
        onEdit: onEdit,
      );
    }
    return CycleOwnerFields(
      strings: strings,
      node: node,
      options: options,
      onEdit: onEdit,
    );
  }
}
