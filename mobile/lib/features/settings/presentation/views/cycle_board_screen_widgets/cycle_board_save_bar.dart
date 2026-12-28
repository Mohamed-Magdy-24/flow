import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/cycle_board_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycle_board_screen_widgets/cycle_node_editor_sheet.dart';

/// The board's editing bar: add a card of any kind the web toolbar
/// offers, undo/redo (#5), tidy (#6), and — once edits are waiting —
/// Discard and Save. Save writes the whole definition through the
/// cycle endpoint; papers in flight keep their version.
class CycleBoardSaveBar extends StatelessWidget {
  const CycleBoardSaveBar({
    super.key,
    required this.strings,
    required this.data,
  });

  final Strings strings;
  final CycleBoardData data;

  @override
  Widget build(BuildContext context) {
    final board = data.board;
    if (board == null || board.id.isEmpty) return const SizedBox.shrink();
    final cubit = context.read<CycleBoardCubit>();
    final issues = data.dirty
        ? board.saveDto.issues
        : const <CycleEditorIssue>[];
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s4),
      child: FlowCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    data.dirty
                        ? strings('canvas.unsavedChanges')
                        : strings('canvas.savedShort'),
                    style: flowText(Tk.tSm, w: FontWeight.w600),
                  ),
                ),
                PopupMenuButton<String>(
                  tooltip: strings('canvas.add'),
                  onSelected: (kind) {
                    final id = cubit.addNode(kind);
                    if (id != null) showCycleNodeEditor(context, id);
                  },
                  itemBuilder: (context) => [
                    for (final kind in const [
                      'trigger',
                      'approval',
                      'subflow',
                      'action',
                    ])
                      PopupMenuItem(
                        value: kind,
                        child: Text(strings('canvas.kind.$kind')),
                      ),
                  ],
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(LucideIcons.plus, size: 16),
                      const SizedBox(width: Tk.s1),
                      Text(strings('canvas.add')),
                    ],
                  ),
                ),
              ],
            ),
            CycleBoardHistoryButtons(strings: strings, data: data),
            if (data.dirty) ...[
              const SizedBox(height: Tk.s3),
              Wrap(
                spacing: Tk.s3,
                children: [
                  FilledButton.icon(
                    onPressed: data.saving || issues.isNotEmpty
                        ? null
                        : cubit.save,
                    icon: const Icon(LucideIcons.save, size: 16),
                    label: Text(strings('canvas.save')),
                  ),
                  OutlinedButton(
                    onPressed: data.saving
                        ? null
                        : () => _confirmDiscard(context, cubit),
                    child: Text(strings('canvas.discardChanges')),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }

  Future<void> _confirmDiscard(
    BuildContext context,
    CycleBoardCubit cubit,
  ) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        content: Text(strings('canvas.discard')),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(strings('cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(strings('canvas.discardChanges')),
          ),
        ],
      ),
    );
    if (confirmed == true) await cubit.discard();
  }
}

/// Undo, redo and tidy, as the web toolbar carries them.
class CycleBoardHistoryButtons extends StatelessWidget {
  const CycleBoardHistoryButtons({
    super.key,
    required this.strings,
    required this.data,
  });

  final Strings strings;
  final CycleBoardData data;

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<CycleBoardCubit>();
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s3),
      child: Wrap(
        spacing: Tk.s2,
        children: [
          OutlinedButton.icon(
            onPressed: data.canUndo ? cubit.undo : null,
            icon: const Icon(LucideIcons.undo2, size: 16),
            label: Text(strings('canvas.undo')),
          ),
          OutlinedButton.icon(
            onPressed: data.canRedo ? cubit.redo : null,
            icon: const Icon(LucideIcons.redo2, size: 16),
            label: Text(strings('canvas.redo')),
          ),
          OutlinedButton.icon(
            onPressed: data.board?.nodes.isEmpty ?? true ? null : cubit.tidy,
            icon: const Icon(LucideIcons.layoutGrid, size: 16),
            label: Text(strings('canvas.tidy')),
          ),
        ],
      ),
    );
  }
}
