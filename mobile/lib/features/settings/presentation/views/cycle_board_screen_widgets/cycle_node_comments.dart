import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';

/// Node comments (#8) in the card editor: the notes managers left on
/// this card, and a box to leave one. A comment saves with the board
/// and travels through draft, rollback and copy, as on the web.
class CycleNodeComments extends StatelessWidget {
  const CycleNodeComments({
    super.key,
    required this.strings,
    required this.node,
    required this.controller,
    required this.canAdd,
    required this.onAdd,
  });

  final Strings strings;
  final CycleEditorNodeDto node;
  final TextEditingController controller;
  final bool canAdd;
  final VoidCallback onAdd;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s4),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          strings('canvasNodeComments'),
          style: flowText(Tk.tSm, w: FontWeight.w600),
        ),
        if (node.comments.isEmpty)
          Padding(
            padding: const EdgeInsets.only(top: Tk.s1),
            child: Text(
              strings('canvasNodeCommentsEmpty'),
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
          ),
        for (final comment in node.comments)
          CycleNodeCommentRow(comment: comment),
        const SizedBox(height: Tk.s3),
        TextField(
          controller: controller,
          maxLines: 2,
          maxLength: 500,
          decoration: InputDecoration(
            labelText: strings('canvasNodeComments'),
            hintText: strings('canvasNodeCommentHint'),
          ),
        ),
        OutlinedButton.icon(
          onPressed: canAdd ? onAdd : null,
          icon: const Icon(LucideIcons.messageSquarePlus, size: 16),
          label: Text(strings('canvasNodeCommentAdd')),
        ),
      ],
    ),
  );
}

/// One note: who left it, and what they said.
class CycleNodeCommentRow extends StatelessWidget {
  const CycleNodeCommentRow({super.key, required this.comment});

  final CycleNodeCommentDto comment;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s2),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          Strings.iso(comment.authorName),
          style: flowText(Tk.tXs, w: FontWeight.w600, color: Palette.muted),
        ),
        Text(comment.body, style: flowText(Tk.tSm, height: 1.4)),
      ],
    ),
  );
}

/// The editor's foot: node comments, then delete the card.
class CycleNodeEditorFooter extends StatelessWidget {
  const CycleNodeEditorFooter({
    super.key,
    required this.strings,
    required this.node,
    required this.controller,
    required this.canAdd,
    required this.onAdd,
    required this.onDelete,
  });

  final Strings strings;
  final CycleEditorNodeDto node;
  final TextEditingController controller;
  final bool canAdd;
  final VoidCallback onAdd;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      CycleNodeComments(
        strings: strings,
        node: node,
        controller: controller,
        canAdd: canAdd,
        onAdd: onAdd,
      ),
      Padding(
        padding: const EdgeInsets.only(top: Tk.s4),
        child: OutlinedButton.icon(
          onPressed: onDelete,
          icon: const Icon(LucideIcons.trash2, size: 16),
          label: Text(strings('canvas.delete')),
        ),
      ),
    ],
  );
}
