import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_node_editor_dto.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_editor_field.dart';

/// Notes left on this card, and the box to leave another — the web
/// inspector's node comments. They save with the drawing.
class AutomationNodeComments extends StatelessWidget {
  const AutomationNodeComments({
    super.key,
    required this.strings,
    required this.node,
    required this.draft,
    required this.onDraft,
    required this.onAdd,
  });

  final Strings strings;
  final AutomationNodeEditorDto node;
  final String draft;
  final ValueChanged<String> onDraft;
  final VoidCallback onAdd;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final comments = node.config.comments;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: Tk.s4),
        Text(
          t('canvasNodeComments'),
          style: flowText(Tk.tSm, w: FontWeight.w600),
        ),
        if (comments.isEmpty)
          AutomationEditorHint(text: t('canvasNodeCommentsEmpty')),
        for (final comment in comments) ...[
          const SizedBox(height: Tk.s2),
          Text(
            comment.authorName,
            style: flowText(Tk.tXs, w: FontWeight.w600, color: Palette.muted),
          ),
          Text(comment.body, style: flowText(Tk.tSm, height: 1.45)),
        ],
        AutomationEditorTextField(
          fieldKey: '${node.id}-comment-${comments.length}',
          label: t('canvasNodeComments'),
          value: draft,
          hint: t('canvasNodeCommentHint'),
          maxLines: 2,
          onChanged: onDraft,
        ),
        const SizedBox(height: Tk.s2),
        OutlinedButton.icon(
          onPressed: draft.trim().isEmpty ? null : onAdd,
          icon: const Icon(LucideIcons.messageSquarePlus, size: 14),
          label: Text(t('canvasNodeCommentAdd')),
        ),
      ],
    );
  }
}
