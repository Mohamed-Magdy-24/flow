import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/automation/domain/automation_canvas_catalog.dart';
import 'package:flow_mobile/features/automation/domain/automation_text.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_definition.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_node_config.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_canvas_data.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_labels.dart';

/// One picker choice, display-ready.
class AutomationEditorOptionDto {
  const AutomationEditorOptionDto({required this.value, required this.label});

  final String value;
  final String label;
}

/// The selected card as the inspector edits it: every field the web
/// inspector shows for its kind, flattened to text, with the pickers'
/// options labelled in the current language.
class AutomationNodeEditorDto {
  const AutomationNodeEditorDto({
    required this.id,
    required this.kind,
    required this.labelEn,
    required this.labelAr,
    required this.config,
    required this.sides,
    required this.types,
    required this.people,
    required this.roles,
    required this.fieldOptions,
  });

  final String id;
  final String kind;
  final String labelEn;
  final String labelAr;

  /// The card's typed settings; the inspector reads fields from it and
  /// answers with patches, never a raw map.
  final AutomationNodeConfig config;

  /// Wire sides this card offers, labelled.
  final List<AutomationEditorOptionDto> sides;
  final List<AutomationEditorOptionDto> types;
  final List<AutomationEditorOptionDto> people;
  final List<AutomationEditorOptionDto> roles;

  /// Condition/set-field field choices: paper columns plus own fields.
  final List<AutomationEditorOptionDto> fieldOptions;

  String get conditionField => config.condition?.firstLeaf.field ?? '';
  String get conditionCmp => config.condition?.firstLeaf.cmp ?? 'eq';
  String get conditionValue => config.condition?.firstLeaf.value ?? '';
}

/// The selected card's inspector data, options labelled.
AutomationNodeEditorDto automationNodeEditorOf(
  Strings strings,
  WorkflowCanvasData data,
  AutomationCanvasNode selected,
) => AutomationNodeEditorDto(
  id: selected.id,
  kind: selected.kind,
  labelEn: selected.labelEn,
  labelAr: selected.labelAr,
  config: selected.config,
  sides: [
    for (final side in automationNodeSides[selected.kind] ?? const <String>[])
      AutomationEditorOptionDto(
        value: side,
        label: automationCanvasSideLabel(strings, side) ?? side,
      ),
  ],
  types: [
    for (final type in data.options.types)
      AutomationEditorOptionDto(
        value: type.code,
        label: strings.isAr && type.nameAr.isNotEmpty
            ? type.nameAr
            : type.nameEn.isEmpty
            ? type.code
            : type.nameEn,
      ),
  ],
  people: [
    for (final person in data.options.people)
      AutomationEditorOptionDto(value: person.id, label: person.fullName),
  ],
  roles: [
    for (final role in data.options.roles)
      AutomationEditorOptionDto(
        value: role,
        label: catalogueSentence(strings, 'roles', role),
      ),
  ],
  fieldOptions: [
    for (final column in automationPaperColumns)
      AutomationEditorOptionDto(
        value: column,
        label: catalogueSentence(strings, 'automation.field', column),
      ),
    for (final key in data.options.fieldKeys)
      AutomationEditorOptionDto(
        value: 'paper.field.$key',
        label: strings('automationFieldOwnField').replaceAll('{name}', key),
      ),
  ],
);
