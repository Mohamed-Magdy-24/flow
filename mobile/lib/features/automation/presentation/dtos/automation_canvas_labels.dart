import 'dart:math' as math;
import 'dart:ui' show Offset;

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/automation/domain/automation_text.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_condition.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_config_facts.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_definition.dart';

/// Canvas geometry, mirroring the cycle board's card size family.
const automationNodeWidth = 200.0;
const automationNodeHeight = 78.0;
const automationCanvasPad = 24.0;

/// One read-back setting on the card being inspected.
class AutomationInspectorFactDto {
  const AutomationInspectorFactDto({required this.label, required this.value});

  final String label;
  final String value;
}

/// The card being read: its name, kind, hint and settings.
class AutomationInspectorDto {
  const AutomationInspectorDto({
    required this.label,
    required this.kindLabel,
    required this.hint,
    required this.facts,
  });

  final String label;
  final String kindLabel;
  final String hint;
  final List<AutomationInspectorFactDto> facts;
}

typedef PlacedCanvasNode = ({String id, AutomationCanvasNode node, Offset at});

/// Saved positions, shifted so the drawing starts at the pad. A drawing
/// whose cards were never laid out (all at one point) reads as a grid
/// instead of a stack.
List<PlacedCanvasNode> placeCanvasNodes(List<AutomationCanvasNode> nodes) {
  if (nodes.isEmpty) return const [];
  final distinct = {for (final node in nodes) '${node.x},${node.y}'};
  if (distinct.length == 1 && nodes.length > 1) {
    return [
      for (var i = 0; i < nodes.length; i++)
        (
          id: nodes[i].id,
          node: nodes[i],
          at: Offset(
            automationCanvasPad +
                (i % 2) * (automationNodeWidth + automationCanvasPad * 2),
            automationCanvasPad +
                (i ~/ 2) * (automationNodeHeight + automationCanvasPad * 2),
          ),
        ),
    ];
  }
  final minX = nodes.map((node) => node.x).reduce(math.min);
  final minY = nodes.map((node) => node.y).reduce(math.min);
  return [
    for (final node in nodes)
      (
        id: node.id,
        node: node,
        at: Offset(
          node.x - minX + automationCanvasPad,
          node.y - minY + automationCanvasPad,
        ),
      ),
  ];
}

String automationWorkflowName(Strings t, AutomationWorkflowDetail detail) {
  final ar = detail.nameAr.trim();
  final en = detail.nameEn.trim();
  final pick = t.isAr ? (ar.isEmpty ? en : ar) : (en.isEmpty ? ar : en);
  return pick.isEmpty ? t('automationWorkflowsName') : pick;
}

String automationCanvasNodeLabel(Strings t, AutomationCanvasNode node) {
  final ar = node.labelAr.trim();
  final en = node.labelEn.trim();
  final pick = t.isAr ? (ar.isEmpty ? en : ar) : (en.isEmpty ? ar : en);
  return pick.isEmpty ? automationCanvasKindLabel(t, node.kind) : pick;
}

String automationCanvasKindLabel(Strings t, String kind) =>
    catalogueSentence(t, 'automation.canvas.kind', kind);

String? automationCanvasSideLabel(Strings t, String? side) =>
    side == null ? null : catalogueSentence(t, 'canvas.side', side);

String automationCanvasVersionLine(
  Strings t,
  AutomationWorkflowDetail detail, {
  String? savedVersionNo,
}) {
  final published = detail.publishedVersionNo?.trim() ?? '';
  final draft = (savedVersionNo ?? detail.draftVersionNo)?.trim() ?? '';
  final live = published.isEmpty
      ? t('automationCanvasNeverPublished')
      : t('automationCanvasOnVersion').replaceAll('{version}', published);
  if (draft.isEmpty || draft == published) return live;
  return '$live · ${t('automationCanvasDraftOpen').replaceAll('{version}', draft)}';
}

AutomationInspectorDto automationInspectorOf(
  Strings t,
  AutomationCanvasNode node,
) => AutomationInspectorDto(
  label: automationCanvasNodeLabel(t, node),
  kindLabel: automationCanvasKindLabel(t, node.kind),
  hint: catalogueSentence(t, 'automation.canvas.kindHint', node.kind),
  facts: [
    for (final fact in node.facts)
      AutomationInspectorFactDto(
        label: automationFactLabel(t, fact.key),
        value: automationFactValue(t, fact),
      ),
    if (!node.condition.isEmpty)
      AutomationInspectorFactDto(
        label: t('canvasCondition'),
        value: automationConditionLine(t, node),
      ),
  ],
);

String automationConditionLine(Strings t, AutomationCanvasNode node) {
  final leaves = <String>[];
  void collect(AutomationCondition condition) {
    if (condition.isLeaf) {
      leaves.add(
        '${condition.field} ${catalogueSentence(t, 'automation.compare', condition.cmp)} ${condition.value}'
            .trim(),
      );
    }
    for (final item in condition.items) {
      collect(item);
    }
    if (condition.item != null) collect(condition.item!);
  }

  collect(node.condition);
  return leaves.isEmpty ? '—' : leaves.join(' · ');
}

String automationFactLabel(Strings t, String key) => switch (key) {
  'type' => t('automationCanvasTriggerType'),
  'action' => t('automationCanvasActionType'),
  'typeCode' => t('automationCanvasDocumentType'),
  'summary' => t('automationCanvasSummary'),
  'amount' => t('automationCanvasAmount'),
  'submit' => t('automationCanvasSubmitIt'),
  'target' => t('automationCanvasTarget'),
  'field' => t('automationCanvasField'),
  'value' => t('automationCanvasValue'),
  'toRole' => t('automationCanvasRole'),
  'decision' => t('automationCanvasDecision'),
  'comment' => t('automationCanvasComment'),
  'url' => t('automationCanvasUrl'),
  'method' => t('automationCanvasMethod'),
  'audience' => t('automationCanvasAudience'),
  'subjectEn' => t('automationCanvasSubjectEn'),
  'subjectAr' => t('automationCanvasSubjectAr'),
  'workflowId' => t('automationCanvasWorkflowId'),
  'kind' => t('automationCanvasWaitKind'),
  'seconds' => t('automationCanvasWaitSeconds'),
  'at' => t('automationCanvasWaitAt'),
  'items' => t('automationCanvasLoopItems'),
  'maxIterations' => t('automationCanvasLoopMax'),
  'statuses' => t('automationCanvasStatuses'),
  _ => key,
};

String automationFactValue(Strings t, AutomationConfigFact fact) =>
    switch (fact.key) {
      'type' => triggerName(t, fact.value),
      'action' => catalogueSentence(t, 'automation.action', fact.value),
      'audience' => catalogueSentence(t, 'automation.audience', fact.value),
      'decision' =>
        fact.value == 'return'
            ? t('automationCanvasReturn')
            : t('automationCanvasApprove'),
      'target' =>
        fact.value == 'created_paper'
            ? t('automationCanvasCreatedPaper')
            : t('automationCanvasTriggerPaper'),
      'kind' =>
        fact.value == 'until'
            ? t('automationCanvasWaitUntil')
            : t('automationCanvasWaitDuration'),
      'submit' => fact.value == 'true' ? t('automationCanvasSubmitIt') : '—',
      _ => fact.value,
    };
String automationInspectorHint(Strings t, String kind) =>
    catalogueSentence(t, 'automation.canvas.kindHint', kind);
