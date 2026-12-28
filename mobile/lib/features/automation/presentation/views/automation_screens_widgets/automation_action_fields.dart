import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/automation/domain/automation_canvas_catalog.dart';
import 'package:flow_mobile/features/automation/domain/automation_text.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_config_patch.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_node_editor_dto.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_action_message_fields.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_action_target_fields.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_editor_field.dart';

/// An action card's inspector: what it does, then that action's fields —
/// the web's seven actions. Fields no editor shows (field values,
/// headers, timeout) are preserved by the config, not printed here.
class AutomationActionFields extends StatelessWidget {
  const AutomationActionFields({
    super.key,
    required this.strings,
    required this.node,
    required this.onPatch,
  });

  final Strings strings;
  final AutomationNodeEditorDto node;
  final ValueChanged<AutomationConfigPatch> onPatch;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final config = node.config;
    final action = config.action.isEmpty ? 'create_paper' : config.action;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        AutomationEditorPicker(
          label: t('automationCanvasActionType'),
          value: action,
          options: [
            for (final kind in automationActions)
              AutomationEditorOptionDto(
                value: kind,
                label: catalogueSentence(t, 'automation.action', kind),
              ),
          ],
          onChanged: (value) => onPatch(AutomationConfigPatch(action: value)),
        ),
        if (action == 'create_paper')
          AutomationCreatePaperFields(strings: t, node: node, onPatch: onPatch),
        if (action == 'set_field' ||
            action == 'assign_stage' ||
            action == 'decide')
          AutomationTargetActionFields(
            strings: t,
            node: node,
            action: action,
            onPatch: onPatch,
          ),
        if (action == 'webhook' ||
            action == 'notify' ||
            action == 'start_workflow')
          AutomationActionMessageFields(
            strings: t,
            node: node,
            action: action,
            onPatch: onPatch,
          ),
      ],
    );
  }
}
