import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/cycle_board_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_approval_fields.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_branch_fields.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_held_by_line.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_node_comments.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_owner_fields.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_stage_permissions_fields.dart';

/// The form inside the sheet, in the web inspector's order.
class CycleNodeEditorForm extends StatelessWidget {
  const CycleNodeEditorForm({
    super.key,
    required this.strings,
    required this.board,
    required this.node,
    required this.data,
    required this.labelController,
    required this.quorumController,
    required this.conditionFieldController,
    required this.conditionValueController,
    required this.commentController,
    required this.onEdit,
    required this.onDelete,
  });

  final Strings strings;
  final CycleBoardDto board;
  final CycleEditorNodeDto node;
  final CycleBoardData data;
  final TextEditingController labelController;
  final TextEditingController quorumController;
  final TextEditingController conditionFieldController;
  final TextEditingController conditionValueController;
  final TextEditingController commentController;
  final void Function(void Function(CycleEditorNodeDto)) onEdit;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<CycleBoardCubit>();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        CycleNodeEditorHeader(
          strings: strings,
          node: node,
          canWriteRules: data.options.canWriteRules,
        ),
        CycleNodeLabelField(
          strings: strings,
          controller: labelController,
          onRename: (text) => onEdit((node) => node.label = text),
        ),
        if (node.isSubflow)
          CycleSubflowFields(
            strings: strings,
            board: board,
            node: node,
            options: data.options,
            onEdit: onEdit,
          )
        else if (!node.isTrigger)
          CycleOwnerFields(
            strings: strings,
            node: node,
            options: data.options,
            onEdit: onEdit,
          ),
        if (node.isApproval)
          CycleApprovalEditorBlock(
            strings: strings,
            node: node,
            data: data,
            quorumController: quorumController,
            onEdit: onEdit,
          ),
        CycleBranchFields(
          strings: strings,
          board: board,
          node: node,
          conditionFieldController: conditionFieldController,
          conditionValueController: conditionValueController,
          onEdit: onEdit,
          onBranchTarget: (side, to) =>
              cubit.setBranchTarget(node.id, side, to),
          onPlainTarget: (to) => cubit.setPlainTarget(node.id, to),
        ),
        CycleNodeEditorFooter(
          strings: strings,
          node: node,
          controller: commentController,
          canAdd: data.options.meName.isNotEmpty,
          onAdd: () {
            cubit.addNodeComment(node.id, commentController.text);
            commentController.clear();
          },
          onDelete: onDelete,
        ),
      ],
    );
  }
}

/// An approval stage's own fields: action, quorum, raised papers and
/// the stage permission matrix, in the web inspector's order.
class CycleApprovalEditorBlock extends StatelessWidget {
  const CycleApprovalEditorBlock({
    super.key,
    required this.strings,
    required this.node,
    required this.data,
    required this.quorumController,
    required this.onEdit,
  });

  final Strings strings;
  final CycleEditorNodeDto node;
  final CycleBoardData data;
  final TextEditingController quorumController;
  final void Function(void Function(CycleEditorNodeDto)) onEdit;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      CycleApprovalFields(
        strings: strings,
        node: node,
        quorumController: quorumController,
        onEdit: onEdit,
      ),
      CycleSpawnFields(
        strings: strings,
        node: node,
        options: data.options,
        onEdit: onEdit,
      ),
      CycleStagePermissionsFields(
        strings: strings,
        node: node,
        options: data.options,
        onEdit: onEdit,
      ),
    ],
  );
}

/// The card's name, the one field every node has.
class CycleNodeLabelField extends StatelessWidget {
  const CycleNodeLabelField({
    super.key,
    required this.strings,
    required this.controller,
    required this.onRename,
  });

  final Strings strings;
  final TextEditingController controller;
  final ValueChanged<String> onRename;

  @override
  Widget build(BuildContext context) => FlowField(
    label: strings('canvas.label'),
    controller: controller,
    onChanged: onRename,
  );
}
