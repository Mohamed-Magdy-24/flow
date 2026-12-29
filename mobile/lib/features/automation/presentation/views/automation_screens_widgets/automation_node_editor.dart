import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_config_patch.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_labels.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_node_editor_dto.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_action_fields.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_condition_fields.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_editor_field.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_node_comments.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_trigger_fields.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_wait_loop_fields.dart';

/// The selected card, editable: both names, its kind's fields, the
/// connect buttons for each side it wires by, and delete — the web
/// inspector plus the board's card actions, under the drawing.
class AutomationNodeEditor extends StatelessWidget {
  const AutomationNodeEditor({
    super.key,
    required this.strings,
    required this.node,
    required this.onRename,
    required this.onPatch,
    required this.onConnect,
    required this.onDelete,
    required this.commentDraft,
    required this.onCommentDraft,
    required this.onAddComment,
  });

  final Strings strings;
  final AutomationNodeEditorDto node;
  final void Function({String? labelEn, String? labelAr}) onRename;
  final ValueChanged<AutomationConfigPatch> onPatch;
  final ValueChanged<String?> onConnect;
  final VoidCallback onDelete;
  final String commentDraft;
  final ValueChanged<String> onCommentDraft;
  final VoidCallback onAddComment;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AutomationNodeHeader(strings: t, node: node, onDelete: onDelete),
          AutomationEditorHint(text: automationInspectorHint(t, node.kind)),
          AutomationEditorTextField(
            fieldKey: '${node.id}-label-en',
            label: t('automationCanvasLabelEn'),
            value: node.labelEn,
            onChanged: (value) => onRename(labelEn: value),
          ),
          AutomationEditorTextField(
            fieldKey: '${node.id}-label-ar',
            label: t('automationCanvasLabelAr'),
            value: node.labelAr,
            onChanged: (value) => onRename(labelAr: value),
          ),
          if (node.kind == 'trigger')
            AutomationTriggerFields(strings: t, node: node, onPatch: onPatch),
          if (node.kind == 'condition')
            AutomationConditionFields(strings: t, node: node, onPatch: onPatch),
          if (node.kind == 'action')
            AutomationActionFields(strings: t, node: node, onPatch: onPatch),
          if (node.kind == 'wait' || node.kind == 'loop')
            AutomationWaitLoopFields(strings: t, node: node, onPatch: onPatch),
          AutomationNodeComments(
            strings: t,
            node: node,
            draft: commentDraft,
            onDraft: onCommentDraft,
            onAdd: onAddComment,
          ),
          const SizedBox(height: Tk.s4),
          AutomationNodeConnectButtons(
            strings: t,
            node: node,
            onConnect: onConnect,
          ),
        ],
      ),
    );
  }
}

/// The card's title and its delete action.
class AutomationNodeHeader extends StatelessWidget {
  const AutomationNodeHeader({
    super.key,
    required this.strings,
    required this.node,
    required this.onDelete,
  });

  final Strings strings;
  final AutomationNodeEditorDto node;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(
        child: Text(
          automationCanvasKindLabel(strings, node.kind),
          style: flowText(Tk.tMd, w: FontWeight.w600),
        ),
      ),
      IconButton(
        tooltip: strings('canvasDelete'),
        icon: const Icon(LucideIcons.trash2, size: 18),
        onPressed: onDelete,
      ),
    ],
  );
}

/// One connect button per open side, or a single one when the card has none.
class AutomationNodeConnectButtons extends StatelessWidget {
  const AutomationNodeConnectButtons({
    super.key,
    required this.strings,
    required this.node,
    required this.onConnect,
  });

  final Strings strings;
  final AutomationNodeEditorDto node;
  final void Function(String? side) onConnect;

  @override
  Widget build(BuildContext context) => Wrap(
    spacing: Tk.s2,
    runSpacing: Tk.s2,
    children: [
      if (node.sides.isEmpty)
        OutlinedButton.icon(
          onPressed: () => onConnect(null),
          icon: const Icon(LucideIcons.cable, size: 16),
          label: Text(strings('canvasConnect')),
        ),
      for (final side in node.sides)
        OutlinedButton.icon(
          onPressed: () => onConnect(side.value),
          icon: const Icon(LucideIcons.cable, size: 16),
          label: Text(
            strings('canvasConnectSide').replaceAll('{side}', side.label),
          ),
        ),
    ],
  );
}
