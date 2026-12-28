import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/automation/domain/automation_canvas_catalog.dart';
import 'package:flow_mobile/features/automation/domain/automation_text.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_condition.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_config_patch.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_node_editor_dto.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_editor_field.dart';

/// The web inspector's condition leaf: field, comparison, value. Editing
/// replaces a stored tree with this leaf, exactly as the web does; the
/// value box hides for the empty/not-empty comparisons.
class AutomationConditionFields extends StatelessWidget {
  const AutomationConditionFields({
    super.key,
    required this.strings,
    required this.node,
    required this.onPatch,
  });

  final Strings strings;
  final AutomationNodeEditorDto node;
  final ValueChanged<AutomationConfigPatch> onPatch;

  void _leaf({String? field, String? cmp, String? value}) => onPatch(
    AutomationConfigPatch(
      condition: AutomationCondition.leaf(
        field: field ?? node.conditionField,
        cmp: cmp ?? node.conditionCmp,
        value: value ?? node.conditionValue,
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        AutomationEditorPicker(
          label: t('canvasConditionField'),
          value: node.conditionField,
          options: node.fieldOptions,
          onChanged: (value) => _leaf(field: value),
        ),
        AutomationEditorPicker(
          label: t('canvasConditionOp'),
          value: node.conditionCmp,
          options: [
            for (final cmp in automationComparisons)
              AutomationEditorOptionDto(
                value: cmp,
                label: catalogueSentence(t, 'automation.compare', cmp),
              ),
          ],
          onChanged: (value) => _leaf(cmp: value),
        ),
        if (node.conditionCmp != 'empty' && node.conditionCmp != 'notEmpty')
          AutomationEditorTextField(
            fieldKey: '${node.id}-condition-value',
            label: t('canvasConditionValue'),
            value: node.conditionValue,
            onChanged: (value) => _leaf(value: value),
          ),
      ],
    );
  }
}
