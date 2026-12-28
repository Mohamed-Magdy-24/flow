import 'package:flow_mobile/features/automation/domain/entities/automation_condition.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_definition.dart';

/// Why a test route stopped, in the web canvas's own five endings.
enum AutomationSimStop { end, noEdge, missingSide, loopLimit, empty }

/// One card the test route visited, and the side it left by, if any.
final class AutomationSimStep {
  const AutomationSimStep({
    required this.nodeId,
    required this.side,
    required this.edgeIndex,
  });

  final String nodeId;
  final String? side;

  /// Index into the definition's edges of the wire taken, if one was.
  final int? edgeIndex;
}

/// The whole dry walk: the cards visited, why it stopped, and the side
/// that had no wire drawn when that is why it stopped.
final class AutomationSimResult {
  const AutomationSimResult({
    required this.steps,
    required this.stop,
    required this.missingSide,
  });

  final List<AutomationSimStep> steps;
  final AutomationSimStop stop;
  final String? missingSide;

  bool visited(String nodeId) => steps.any((step) => step.nodeId == nodeId);

  bool tookEdge(int index) => steps.any((step) => step.edgeIndex == index);
}

/// Every field the drawing's conditions read, in the order the cards ask
/// for them — the test route's sample inputs.
List<String> automationConditionFields(AutomationDefinition definition) {
  final fields = <String>[];
  for (final node in definition.nodes) {
    for (final field in node.condition.fields) {
      if (!fields.contains(field)) fields.add(field);
    }
  }
  return fields;
}

/// Walks the drawing the way the engine would, exactly as the web test
/// route does: from the trigger, down the side each condition chooses; a
/// loop takes its body once and then its exit. Nothing is saved, sent or
/// approved — it only reads the definition already on the phone.
AutomationSimResult simulateAutomation(
  AutomationDefinition definition,
  List<AutomationSimInput> inputs,
) {
  const maxSteps = 100;
  if (definition.nodes.isEmpty) {
    return const AutomationSimResult(
      steps: [],
      stop: AutomationSimStop.empty,
      missingSide: null,
    );
  }
  final incoming = {for (final edge in definition.edges) edge.to};
  var current =
      definition.nodes.where((node) => node.kind == 'trigger').firstOrNull ??
      definition.nodes
          .where((node) => !incoming.contains(node.id))
          .firstOrNull ??
      definition.nodes.first;
  final steps = <AutomationSimStep>[];
  final visits = <({String id, int count})>[];

  for (var guard = 0; guard < maxSteps; guard++) {
    final seen =
        (visits
                .where((visit) => visit.id == current.id)
                .map((visit) => visit.count)
                .firstOrNull ??
            0) +
        1;
    visits
      ..removeWhere((visit) => visit.id == current.id)
      ..add((id: current.id, count: seen));
    final outgoing = [
      for (var i = 0; i < definition.edges.length; i++)
        if (definition.edges[i].from == current.id) i,
    ];
    String? side;
    if (current.kind == 'loop') {
      side = seen == 1 ? 'body' : 'done';
    } else if (!current.condition.isEmpty &&
        outgoing.any(
          (i) =>
              definition.edges[i].when == 'true' ||
              definition.edges[i].when == 'false',
        )) {
      side = current.condition.evaluate(inputs) ? 'true' : 'false';
    }
    if (outgoing.isEmpty) {
      steps.add(
        AutomationSimStep(nodeId: current.id, side: side, edgeIndex: null),
      );
      return AutomationSimResult(
        steps: steps,
        stop: current.kind == 'end'
            ? AutomationSimStop.end
            : AutomationSimStop.noEdge,
        missingSide: null,
      );
    }
    final taken = side != null
        ? outgoing.where((i) => definition.edges[i].when == side).firstOrNull
        : outgoing.where((i) => definition.edges[i].when == null).firstOrNull ??
              outgoing.first;
    if (taken == null) {
      steps.add(
        AutomationSimStep(nodeId: current.id, side: side, edgeIndex: null),
      );
      return AutomationSimResult(
        steps: steps,
        stop: AutomationSimStop.missingSide,
        missingSide: side,
      );
    }
    steps.add(
      AutomationSimStep(nodeId: current.id, side: side, edgeIndex: taken),
    );
    final next = definition.nodeById(definition.edges[taken].to);
    if (next == null) {
      return AutomationSimResult(
        steps: steps,
        stop: AutomationSimStop.noEdge,
        missingSide: null,
      );
    }
    current = next;
  }
  return AutomationSimResult(
    steps: steps,
    stop: AutomationSimStop.loopLimit,
    missingSide: null,
  );
}
