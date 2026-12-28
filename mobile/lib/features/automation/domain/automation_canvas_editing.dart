import 'package:flow_mobile/features/automation/domain/entities/automation_definition.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_node_config.dart';

import 'package:flow_mobile/features/automation/domain/automation_canvas_catalog.dart';

/// Why a wire was refused, in the web board's own two refusals.
enum AutomationConnectRefusal { sideTaken, branchFull }

/// The outcome of drawing one wire: the new drawing, or the refusal the
/// screen must say out loud.
final class AutomationConnectResult {
  const AutomationConnectResult.ok(this.definition)
    : refusal = null,
      side = null;

  const AutomationConnectResult.refused(this.refusal, this.side)
    : definition = null;

  final AutomationDefinition? definition;
  final AutomationConnectRefusal? refusal;
  final String? side;
}

/// A fresh card of [kind] under the drawing, as the web's Add places it.
/// The id is unique against the drawing and matches the server's shape.
AutomationDefinition automationAddNode(
  AutomationDefinition definition,
  String kind, {
  required String labelEn,
  required String labelAr,
}) {
  final taken = {for (final node in definition.nodes) node.id};
  var n = definition.nodes.length + 1;
  while (taken.contains('node_$n')) {
    n++;
  }
  final lowest = definition.nodes.fold<double>(
    0,
    (max, node) => node.y > max ? node.y : max,
  );
  final node = AutomationCanvasNode(
    id: 'node_$n',
    kind: kind,
    labelEn: labelEn,
    labelAr: labelAr,
    x: 40,
    y: definition.nodes.isEmpty ? 40 : lowest + 130,
    config: AutomationNodeConfig.seed(kind),
  );
  return definition.copyWith(nodes: [...definition.nodes, node]);
}

AutomationDefinition automationRemoveNode(
  AutomationDefinition definition,
  String id,
) => definition.copyWith(
  nodes: [
    for (final node in definition.nodes)
      if (node.id != id) node,
  ],
  edges: [
    for (final edge in definition.edges)
      if (edge.from != id && edge.to != id) edge,
  ],
);

AutomationDefinition automationRemoveEdge(
  AutomationDefinition definition,
  int index,
) => definition.copyWith(
  edges: [
    for (var i = 0; i < definition.edges.length; i++)
      if (i != index) definition.edges[i],
  ],
);

/// Draws a wire from [from] to [to], leaving by [side] when one was
/// armed, else by the first free side — the web board's exact rule,
/// including refusing a taken side instead of silently rewiring it.
/// A duplicate or self wire is a no-op, as on the web.
AutomationConnectResult automationConnect(
  AutomationDefinition definition, {
  required String from,
  required String to,
  required String? side,
}) {
  if (from == to) return AutomationConnectResult.ok(definition);
  final source = definition.nodeById(from);
  final outgoing = [
    for (final edge in definition.edges)
      if (edge.from == from) edge,
  ];
  String? branch;
  if (side != null) {
    if (outgoing.any((edge) => edge.when == side)) {
      return AutomationConnectResult.refused(
        AutomationConnectRefusal.sideTaken,
        side,
      );
    }
    branch = side;
  } else {
    final sides = automationNodeSides[source?.kind] ?? const <String>[];
    if (sides.isNotEmpty) {
      final taken = {for (final edge in outgoing) edge.when};
      branch = sides.where((s) => !taken.contains(s)).firstOrNull;
      if (branch == null) {
        return const AutomationConnectResult.refused(
          AutomationConnectRefusal.branchFull,
          null,
        );
      }
    }
  }
  final duplicate = definition.edges.any(
    (edge) => edge.from == from && edge.to == to && edge.when == branch,
  );
  if (duplicate) return AutomationConnectResult.ok(definition);
  return AutomationConnectResult.ok(
    definition.copyWith(
      edges: [
        ...definition.edges,
        AutomationCanvasEdge(from: from, to: to, when: branch),
      ],
    ),
  );
}

/// Lays the drawing out in route order, four to a row — the web Tidy.
AutomationDefinition automationTidy(AutomationDefinition definition) {
  if (definition.nodes.isEmpty) return definition;
  final next = <String, String>{};
  for (final edge in definition.edges) {
    next.putIfAbsent(edge.from, () => edge.to);
  }
  final incoming = {for (final edge in definition.edges) edge.to};
  var cursor =
      definition.nodes.where((n) => n.kind == 'trigger').firstOrNull?.id ??
      definition.nodes.where((n) => !incoming.contains(n.id)).firstOrNull?.id ??
      definition.nodes.first.id;
  final ordered = <AutomationCanvasNode>[];
  final seen = <String>{};
  while (seen.add(cursor)) {
    final node = definition.nodeById(cursor);
    if (node != null) ordered.add(node);
    cursor = next[cursor] ?? '';
    if (cursor.isEmpty) break;
  }
  final rest = [...definition.nodes]..sort((a, b) => a.x.compareTo(b.x));
  for (final node in rest) {
    if (seen.add(node.id)) ordered.add(node);
  }
  return definition.copyWith(
    nodes: [
      for (var i = 0; i < ordered.length; i++)
        ordered[i].copyWith(x: 40 + (i % 4) * 340, y: 40 + (i ~/ 4) * 200),
    ],
  );
}
