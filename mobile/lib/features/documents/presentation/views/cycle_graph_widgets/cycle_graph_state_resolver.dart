import 'package:flow_mobile/core/domain/document_status.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_editor_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_graph_node_state_resolver.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_graph_path_marker.dart';

/// Where the paper stands on the drawn graph, per node and per wire. The taken path is
/// found by walking the edges between the stages the paper really decided, in decision
/// order, so a false side taken lights exactly like a true side; a stage the paper could
/// still loop back to stays upcoming, never written off as not taken.
CycleGraphStates cycleGraphStates({
  required List<CycleGraphNodeData> nodes,
  required List<CycleGraphEdgeData> edges,
  required String status,
  required int? currentStep,
  required int revision,
  required List<CycleDecisionData> decisions,
}) {
  final byId = {for (final n in nodes) n.id: n};
  final byStep = <int, CycleGraphNodeData>{};
  for (final n in nodes) {
    if (cycleStageKinds.contains(n.kind) && n.stepNo != null) {
      byStep.putIfAbsent(n.stepNo!, () => n);
    }
  }
  final outgoing = <String, List<int>>{};
  for (var i = 0; i < edges.length; i++) {
    if (!byId.containsKey(edges[i].from) || !byId.containsKey(edges[i].to)) {
      continue;
    }
    outgoing.putIfAbsent(edges[i].from, () => []).add(i);
  }

  final st = DocumentStatus.fromWire(status);
  final finished = st == DocumentStatus.approved || st == DocumentStatus.paid;
  final inReview = st == DocumentStatus.inReview;
  final draft = st == DocumentStatus.draft;
  final returnedPaper = status.startsWith('RETURNED');

  final latest = <int, CycleDecisionData>{};
  for (final d in decisions) {
    if (d.revision != revision || d.decision == null) continue;
    final held = latest[d.stepNo];
    final at = d.decidedAt?.millisecondsSinceEpoch ?? 0;
    final heldAt = held?.decidedAt?.millisecondsSinceEpoch ?? 0;
    if (held == null || at >= heldAt) latest[d.stepNo] = d;
  }
  final visitedDecisions =
      latest.values.where((d) => d.decision == 'approved').toList()
        ..sort((a, b) {
          final byTime = (a.decidedAt?.millisecondsSinceEpoch ?? 0).compareTo(
            b.decidedAt?.millisecondsSinceEpoch ?? 0,
          );
          return byTime != 0 ? byTime : a.stepNo.compareTo(b.stepNo);
        });
  final visitedSteps = visitedDecisions.map((d) => d.stepNo).toList();
  final visited = visitedSteps.toSet();
  final returnedSteps = latest.values
      .where((d) => d.decision == 'returned')
      .map((d) => d.stepNo)
      .toSet();
  final currentNode = inReview && currentStep != null
      ? byStep[currentStep]
      : null;

  Set<String> reachableFrom(String start) {
    final seen = <String>{start};
    final queue = <String>[start];
    while (queue.isNotEmpty) {
      final id = queue.removeAt(0);
      for (final i in outgoing[id] ?? const <int>[]) {
        if (seen.add(edges[i].to)) queue.add(edges[i].to);
      }
    }
    return seen;
  }

  final trigger = nodes.where((n) => n.kind == 'trigger').firstOrNull;
  final anchors = <String>[];
  if (trigger != null && !draft) anchors.add(trigger.id);
  for (final stepNo in visitedSteps) {
    final node = byStep[stepNo];
    if (node != null && !anchors.contains(node.id)) anchors.add(node.id);
  }
  if (currentNode != null && !anchors.contains(currentNode.id)) {
    anchors.add(currentNode.id);
  }

  final marked = cycleGraphMarkTakenPaths(
    edges: edges,
    index: CycleGraphIndex(
      outgoing: outgoing,
      byId: byId,
      byStep: byStep,
      latest: latest,
    ),
    anchors: anchors,
    currentNode: currentNode,
    visitedSteps: visitedSteps,
  );
  final edgeStates = marked.edgeStates;
  final onPath = marked.onPath;
  var takenBranchByNode = marked.takenBranchByNode;

  // A finished paper whose last stage is a condition took the side that ends the cycle,
  // claimed only when exactly one side fits.
  if (finished && anchors.isNotEmpty) {
    final last = byId[anchors.last]!;
    final sides = (outgoing[last.id] ?? const <int>[])
        .where((i) => edges[i].branch != null)
        .toList();
    if (sides.isNotEmpty && !takenBranchByNode.contains(last.id)) {
      final ending = sides.where((i) {
        final downstream = reachableFrom(edges[i].to);
        return !downstream.any((id) {
          final node = byId[id]!;
          return cycleStageKinds.contains(node.kind) &&
              node.stepNo != null &&
              !visited.contains(node.stepNo);
        });
      }).toList();
      if (ending.length == 1) {
        final i = ending.single;
        takenBranchByNode = takenBranchByNode.withBranch(
          last.id,
          edges[i].branch!,
        );
        edgeStates[i] = CycleEdgeState.taken;
        var cursor = edges[i].to;
        onPath.add(cursor);
        while (true) {
          final next = (outgoing[cursor] ?? const <int>[])
              .where(
                (j) =>
                    byId[edges[j].to]!.kind != 'approval' &&
                    edgeStates[j] != CycleEdgeState.taken,
              )
              .firstOrNull;
          if (next == null) break;
          edgeStates[next] = CycleEdgeState.taken;
          cursor = edges[next].to;
          if (!onPath.add(cursor)) break;
        }
      }
    } else if (sides.isEmpty) {
      for (final i in outgoing[last.id] ?? const <int>[]) {
        if (byId[edges[i].to]!.kind != 'approval') {
          edgeStates[i] = CycleEdgeState.taken;
          onPath.add(edges[i].to);
        }
      }
    }
  }

  final aheadOfCurrent = currentNode == null
      ? null
      : reachableFrom(currentNode.id);
  final nodeStates = cycleGraphNodeStates(
    nodes: nodes,
    draft: draft,
    inReview: inReview,
    finished: finished,
    returnedPaper: returnedPaper,
    visited: visited,
    returnedSteps: returnedSteps,
    currentNode: currentNode,
    aheadOfCurrent: aheadOfCurrent,
    onPath: onPath,
  );
  cycleGraphMarkNotTakenEdges(
    edges: edges,
    edgeStates: edgeStates,
    takenBranchByNode: takenBranchByNode,
    nodeStates: nodeStates,
  );

  return CycleGraphStates(nodeStates, edgeStates, takenBranchByNode);
}
