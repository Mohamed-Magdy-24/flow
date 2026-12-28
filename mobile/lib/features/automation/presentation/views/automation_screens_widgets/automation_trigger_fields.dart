import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/automation/domain/automation_canvas_catalog.dart';
import 'package:flow_mobile/features/automation/domain/automation_text.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_config_patch.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_node_editor_dto.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_condition_fields.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_editor_field.dart';

/// A trigger card's inspector: what starts it, the statuses or field or
/// schedule that kind needs, and the optional condition filter — the web
/// fields, with the field-changed picker the web left empty filled from
/// the same field options its condition picker uses.
class AutomationTriggerFields extends StatelessWidget {
  const AutomationTriggerFields({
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
    final type = config.type.isEmpty ? 'paper_submitted' : config.type;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        AutomationEditorPicker(
          label: t('automationCanvasTriggerType'),
          value: type,
          options: [
            for (final kind in automationTriggerTypes)
              AutomationEditorOptionDto(
                value: kind,
                label: catalogueSentence(t, 'automation.triggerKind', kind),
              ),
          ],
          onChanged: (value) => onPatch(AutomationConfigPatch(type: value)),
        ),
        if (type == 'paper_status') ...[
          AutomationEditorTextField(
            fieldKey: '${node.id}-statuses',
            label: t('automationCanvasStatuses'),
            value: config.statuses.join(', '),
            onChanged: (value) => onPatch(
              AutomationConfigPatch(
                statuses: [
                  for (final part in value.split(','))
                    if (part.trim().isNotEmpty) part.trim(),
                ],
              ),
            ),
          ),
          AutomationEditorHint(text: t('automationCanvasStatusesHint')),
        ],
        if (type == 'field_changed')
          AutomationEditorPicker(
            label: t('automationCanvasField'),
            value: config.field,
            options: node.fieldOptions,
            allowEmpty: true,
            onChanged: (value) => onPatch(AutomationConfigPatch(field: value)),
          ),
        if (type == 'schedule')
          AutomationTriggerScheduleFields(
            strings: t,
            node: node,
            onPatch: onPatch,
          ),
        AutomationEditorHint(text: t('automationCanvasConditionOptional')),
        AutomationConditionFields(strings: t, node: node, onPatch: onPatch),
      ],
    );
  }
}

/// A schedule trigger's cadence: every N minutes, or daily at a time.
class AutomationTriggerScheduleFields extends StatelessWidget {
  const AutomationTriggerScheduleFields({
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
          label: t('automationCanvasScheduleKind'),
          value: config.scheduleKind.isEmpty
              ? 'every_minutes'
              : config.scheduleKind,
          options: [
            AutomationEditorOptionDto(
              value: 'every_minutes',
              label: t('automationCanvasEveryMinutes'),
            ),
            AutomationEditorOptionDto(
              value: 'daily',
              label: t('automationCanvasDailyAt'),
            ),
          ],
          onChanged: (value) => onPatch(
            AutomationConfigPatch(
              scheduleKind: value,
              scheduleMinutes: value == 'daily'
                  ? null
                  : config.scheduleMinutes ?? 60,
              scheduleTime: value == 'daily'
                  ? (config.scheduleTime.isEmpty
                        ? '08:00'
                        : config.scheduleTime)
                  : config.scheduleTime,
            ),
          ),
        ),
        if (config.scheduleKind == 'daily')
          AutomationEditorTextField(
            fieldKey: '${node.id}-schedule-time',
            label: t('automationCanvasTime'),
            value: config.scheduleTime,
            onChanged: (value) =>
                onPatch(AutomationConfigPatch(scheduleTime: value)),
          )
        else
          AutomationEditorTextField(
            fieldKey: '${node.id}-schedule-minutes',
            label: t('automationCanvasMinutes'),
            value: '${config.scheduleMinutes ?? 60}',
            keyboard: TextInputType.number,
            onChanged: (value) => onPatch(
              AutomationConfigPatch(
                scheduleMinutes: int.tryParse(value.trim()) ?? 60,
              ),
            ),
          ),
      ],
    );
  }
}
