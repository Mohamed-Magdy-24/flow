import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/domain/automation_canvas_catalog.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_config_patch.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_node_editor_dto.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_editor_field.dart';

/// A create-paper action's fields: type, summary, amount, submit.
class AutomationCreatePaperFields extends StatelessWidget {
  const AutomationCreatePaperFields({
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
        AutomationEditorPicker(
          label: t('automationCanvasDocumentType'),
          value: config.typeCode,
          options: node.types,
          allowEmpty: true,
          onChanged: (value) => onPatch(AutomationConfigPatch(typeCode: value)),
        ),
        AutomationEditorTextField(
          fieldKey: '${node.id}-summary',
          label: t('automationCanvasSummary'),
          value: config.summary,
          onChanged: (value) => onPatch(AutomationConfigPatch(summary: value)),
        ),
        AutomationEditorHint(text: t('automationCanvasTemplateHint')),
        AutomationEditorTextField(
          fieldKey: '${node.id}-amount',
          label: t('automationCanvasAmount'),
          value: config.amount ?? '',
          onChanged: (value) => onPatch(
            AutomationConfigPatch(amount: value.isEmpty ? null : value),
          ),
        ),
        Padding(
          padding: const EdgeInsets.only(top: Tk.s2),
          child: CheckboxListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(t('automationCanvasSubmitIt'), style: flowText(Tk.tSm)),
            value: config.submit,
            onChanged: (value) =>
                onPatch(AutomationConfigPatch(submit: value ?? false)),
          ),
        ),
      ],
    );
  }
}

/// Set-field, assign-stage and decide actions: which paper, then the
/// one setting that action carries.
class AutomationTargetActionFields extends StatelessWidget {
  const AutomationTargetActionFields({
    super.key,
    required this.strings,
    required this.node,
    required this.action,
    required this.onPatch,
  });

  final Strings strings;
  final AutomationNodeEditorDto node;
  final String action;
  final ValueChanged<AutomationConfigPatch> onPatch;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final config = node.config;
    final target = AutomationTargetPicker(
      strings: t,
      node: node,
      onPatch: onPatch,
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (action == 'set_field')
          AutomationSetFieldFields(
            strings: t,
            node: node,
            target: target,
            onPatch: onPatch,
          ),
        if (action == 'assign_stage') ...[
          target,
          AutomationEditorPicker(
            label: t('automationCanvasRole'),
            value: config.toRole ?? '',
            options: node.roles,
            allowEmpty: true,
            onChanged: (value) => onPatch(
              AutomationConfigPatch(toRole: value.isEmpty ? null : value),
            ),
          ),
        ],
        if (action == 'decide') ...[
          target,
          AutomationEditorPicker(
            label: t('automationCanvasDecision'),
            value: config.decision.isEmpty ? 'approve' : config.decision,
            options: [
              AutomationEditorOptionDto(
                value: 'approve',
                label: t('automationCanvasApprove'),
              ),
              AutomationEditorOptionDto(
                value: 'return',
                label: t('automationCanvasReturn'),
              ),
            ],
            onChanged: (value) =>
                onPatch(AutomationConfigPatch(decision: value)),
          ),
          AutomationEditorTextField(
            fieldKey: '${node.id}-comment',
            label: t('automationCanvasComment'),
            value: config.comment ?? '',
            onChanged: (value) => onPatch(
              AutomationConfigPatch(comment: value.isEmpty ? null : value),
            ),
          ),
        ],
      ],
    );
  }
}

/// The set_field action: which field, and the value written into it.
class AutomationSetFieldFields extends StatelessWidget {
  const AutomationSetFieldFields({
    super.key,
    required this.strings,
    required this.node,
    required this.target,
    required this.onPatch,
  });

  final Strings strings;
  final AutomationNodeEditorDto node;
  final Widget target;
  final ValueChanged<AutomationConfigPatch> onPatch;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final config = node.config;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        target,
        AutomationEditorPicker(
          label: t('automationCanvasField'),
          value: config.field,
          options: [
            for (final key in automationSetFieldKeys)
              AutomationEditorOptionDto(value: key, label: key),
            for (final option in node.fieldOptions)
              if (option.value.startsWith('paper.field.'))
                AutomationEditorOptionDto(
                  value: option.value.substring('paper.field.'.length),
                  label: option.label,
                ),
          ],
          allowEmpty: true,
          onChanged: (value) => onPatch(AutomationConfigPatch(field: value)),
        ),
        AutomationEditorTextField(
          fieldKey: '${node.id}-value',
          label: t('automationCanvasValue'),
          value: config.value,
          onChanged: (value) => onPatch(AutomationConfigPatch(value: value)),
        ),
      ],
    );
  }
}
