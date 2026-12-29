import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_config_patch.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_node_editor_dto.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_editor_field.dart';

/// Wait and loop cards' inspector fields, as the web shows them.
class AutomationWaitLoopFields extends StatelessWidget {
  const AutomationWaitLoopFields({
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
    if (node.kind == 'loop') {
      return AutomationLoopFields(strings: t, node: node, onPatch: onPatch);
    }
    final waitKind = config.waitKind.isEmpty ? 'duration' : config.waitKind;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        AutomationEditorPicker(
          label: t('automationCanvasWaitKind'),
          value: waitKind,
          options: [
            AutomationEditorOptionDto(
              value: 'duration',
              label: t('automationCanvasWaitDuration'),
            ),
            AutomationEditorOptionDto(
              value: 'until',
              label: t('automationCanvasWaitUntil'),
            ),
          ],
          onChanged: (value) => onPatch(AutomationConfigPatch(waitKind: value)),
        ),
        if (waitKind == 'until')
          AutomationEditorTextField(
            fieldKey: '${node.id}-wait-at',
            label: t('automationCanvasWaitAt'),
            value: config.at,
            onChanged: (value) => onPatch(AutomationConfigPatch(at: value)),
          )
        else
          AutomationEditorTextField(
            fieldKey: '${node.id}-wait-seconds',
            label: t('automationCanvasWaitSeconds'),
            value: '${config.seconds ?? 0}',
            keyboard: TextInputType.number,
            onChanged: (value) => onPatch(
              AutomationConfigPatch(seconds: int.tryParse(value.trim()) ?? 0),
            ),
          ),
      ],
    );
  }
}

/// A loop card's fields: what it walks and how many times at most.
class AutomationLoopFields extends StatelessWidget {
  const AutomationLoopFields({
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
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        AutomationEditorTextField(
          fieldKey: '${node.id}-loop-items',
          label: t('automationCanvasLoopItems'),
          value: config.items,
          hint: t('automationCanvasLoopItemsHint'),
          onChanged: (value) => onPatch(AutomationConfigPatch(items: value)),
        ),
        AutomationEditorTextField(
          fieldKey: '${node.id}-loop-max',
          label: t('automationCanvasLoopMax'),
          value: '${config.maxIterations ?? 10}',
          keyboard: TextInputType.number,
          onChanged: (value) => onPatch(
            AutomationConfigPatch(maxIterations: int.tryParse(value.trim()) ?? 1),
          ),
        ),
        AutomationEditorHint(text: t('automationCanvasLoopHint')),
      ],
    );
  }
}
