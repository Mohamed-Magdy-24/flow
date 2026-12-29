import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/automation/domain/automation_text.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_config_patch.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_node_editor_dto.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_editor_field.dart';

/// The webhook, notify and start-workflow action fields. Notify's role
/// audience gets the role picker the web inspector omits, so a role
/// audience saved here names a role instead of nobody.
class AutomationActionMessageFields extends StatelessWidget {
  const AutomationActionMessageFields({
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
    if (action == 'webhook') {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AutomationEditorTextField(
            fieldKey: '${node.id}-url',
            label: t('automationCanvasUrl'),
            value: config.url,
            keyboard: TextInputType.url,
            onChanged: (value) => onPatch(AutomationConfigPatch(url: value)),
          ),
          AutomationEditorPicker(
            label: t('automationCanvasMethod'),
            value: config.method.isEmpty ? 'POST' : config.method,
            options: const [
              AutomationEditorOptionDto(value: 'POST', label: 'POST'),
              AutomationEditorOptionDto(value: 'PUT', label: 'PUT'),
              AutomationEditorOptionDto(value: 'PATCH', label: 'PATCH'),
            ],
            onChanged: (value) => onPatch(AutomationConfigPatch(method: value)),
          ),
          AutomationEditorTextField(
            fieldKey: '${node.id}-body',
            label: t('automationCanvasBody'),
            value: config.body.isEmpty ? '{}' : config.body,
            maxLines: 4,
            onChanged: (value) => onPatch(AutomationConfigPatch(body: value)),
          ),
        ],
      );
    }
    if (action == 'start_workflow') {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AutomationEditorTextField(
            fieldKey: '${node.id}-workflow-id',
            label: t('automationCanvasWorkflowId'),
            value: config.workflowId,
            onChanged: (value) =>
                onPatch(AutomationConfigPatch(workflowId: value)),
          ),
          AutomationEditorHint(text: t('automationCanvasWorkflowIdHint')),
        ],
      );
    }
    return AutomationNotifyFields(strings: t, node: node, onPatch: onPatch);
  }
}

/// A notify action's fields: audience, person or role, both subjects
/// and both bodies.
class AutomationNotifyFields extends StatelessWidget {
  const AutomationNotifyFields({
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
    final audience = config.audience.isEmpty ? 'owner' : config.audience;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        AutomationEditorPicker(
          label: t('automationCanvasAudience'),
          value: audience,
          options: [
            for (final kind in [
              'owner',
              'creator',
              'step_holder',
              'user',
              'role',
            ])
              AutomationEditorOptionDto(
                value: kind,
                label: catalogueSentence(t, 'automation.audience', kind),
              ),
          ],
          onChanged: (value) => onPatch(AutomationConfigPatch(audience: value)),
        ),
        if (audience == 'user')
          AutomationEditorPicker(
            label: t('canvasOwnerPerson'),
            value: config.userId ?? '',
            options: node.people,
            allowEmpty: true,
            onChanged: (value) => onPatch(
              AutomationConfigPatch(userId: value.isEmpty ? null : value),
            ),
          ),
        if (audience == 'role')
          AutomationEditorPicker(
            label: t('automationCanvasRole'),
            value: config.role ?? '',
            options: node.roles,
            allowEmpty: true,
            onChanged: (value) => onPatch(
              AutomationConfigPatch(role: value.isEmpty ? null : value),
            ),
          ),
        AutomationMessageBodies(strings: t, node: node, onPatch: onPatch),
      ],
    );
  }
}

/// The four message boxes: subject and body, each in English and Arabic.
class AutomationMessageBodies extends StatelessWidget {
  const AutomationMessageBodies({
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
          fieldKey: '${node.id}-subject-en',
          label: t('automationCanvasSubjectEn'),
          value: config.subjectEn,
          onChanged: (value) =>
              onPatch(AutomationConfigPatch(subjectEn: value)),
        ),
        AutomationEditorTextField(
          fieldKey: '${node.id}-subject-ar',
          label: t('automationCanvasSubjectAr'),
          value: config.subjectAr,
          onChanged: (value) =>
              onPatch(AutomationConfigPatch(subjectAr: value)),
        ),
        AutomationEditorTextField(
          fieldKey: '${node.id}-body-en',
          label: t('automationCanvasBodyEn'),
          value: config.bodyEn,
          maxLines: 3,
          onChanged: (value) => onPatch(AutomationConfigPatch(bodyEn: value)),
        ),
        AutomationEditorTextField(
          fieldKey: '${node.id}-body-ar',
          label: t('automationCanvasBodyAr'),
          value: config.bodyAr,
          maxLines: 3,
          onChanged: (value) => onPatch(AutomationConfigPatch(bodyAr: value)),
        ),
      ],
    );
  }
}
