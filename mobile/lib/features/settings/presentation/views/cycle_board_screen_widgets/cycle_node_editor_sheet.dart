import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/cycle_board_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_node_editor_form.dart';

/// Opens one card's definition for editing, the phone's form of the
/// web inspector. Edits land on the draft at once and the board's
/// Save writes them; closing the sheet keeps them, Discard undoes.
Future<void> showCycleNodeEditor(BuildContext context, String nodeId) {
  final cubit = context.read<CycleBoardCubit>();
  final locale = context.read<LocaleCubit>();
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Palette.surface,
    builder: (context) => MultiBlocProvider(
      providers: [
        BlocProvider.value(value: cubit),
        BlocProvider.value(value: locale),
      ],
      child: CycleNodeEditorSheet(nodeId: nodeId),
    ),
  );
}

/// The sheet itself: name, holder, what the stage does, the papers it
/// raises, who may view or edit at it, and where each side leads.
class CycleNodeEditorSheet extends StatefulWidget {
  const CycleNodeEditorSheet({super.key, required this.nodeId});

  final String nodeId;

  @override
  State<CycleNodeEditorSheet> createState() => _CycleNodeEditorSheetState();
}

class _CycleNodeEditorSheetState extends State<CycleNodeEditorSheet> {
  final _label = TextEditingController();
  final _quorum = TextEditingController();
  final _conditionField = TextEditingController();
  final _conditionValue = TextEditingController();
  final _comment = TextEditingController();
  bool _seeded = false;

  @override
  void dispose() {
    _label.dispose();
    _quorum.dispose();
    _conditionField.dispose();
    _conditionValue.dispose();
    _comment.dispose();
    super.dispose();
  }

  void _seed(CycleBoardDto board, CycleEditorNodeDto node, Strings strings) {
    if (_seeded) return;
    _seeded = true;
    _label.text = board.labelOf(node, strings);
    _quorum.text = '${node.approvalQuorum}';
    _conditionField.text = node.condition?.field ?? '';
    _conditionValue.text = node.condition?.value ?? '';
  }

  @override
  Widget build(BuildContext context) =>
      BlocSelector<CycleBoardCubit, ResourceState<CycleBoardData>, int>(
        selector: (state) =>
            state is ResourceLoaded<CycleBoardData> ? state.data.revision : -1,
        builder: (context, revision) {
          final cubit = context.read<CycleBoardCubit>();
          final state = cubit.state;
          final data = state is ResourceLoaded<CycleBoardData>
              ? state.data
              : null;
          final board = data?.board;
          final node = board?.nodeById(widget.nodeId);
          if (data == null || board == null || node == null) {
            return const SizedBox.shrink();
          }
          final strings = context.watch<LocaleCubit>().state;
          _seed(board, node, strings);
          void onEdit(void Function(CycleEditorNodeDto) edit) {
            final hadCondition = node.condition != null;
            cubit.editNode(node.id, edit);
            if (node.ownerIsPerson && _quorum.text != '1') _quorum.text = '1';
            if (!hadCondition && node.condition != null) {
              _conditionField.text = node.condition!.field;
              _conditionValue.text = node.condition!.value;
            }
          }

          return SafeArea(
            child: Padding(
              padding: EdgeInsets.only(
                bottom: MediaQuery.viewInsetsOf(context).bottom,
              ),
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(Tk.s4),
                child: CycleNodeEditorForm(
                  strings: strings,
                  board: board,
                  node: node,
                  data: data,
                  labelController: _label,
                  quorumController: _quorum,
                  conditionFieldController: _conditionField,
                  conditionValueController: _conditionValue,
                  commentController: _comment,
                  onEdit: onEdit,
                  onDelete: () {
                    cubit.deleteNode(node.id);
                    Navigator.of(context).pop();
                  },
                ),
              ),
            ),
          );
        },
      );
}
