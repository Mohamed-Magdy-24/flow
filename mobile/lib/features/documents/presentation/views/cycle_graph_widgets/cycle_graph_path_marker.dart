import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_editor_dto.dart';

/// The graph indexed for walking: outgoing wires per node, nodes by
/// id and by step, and the latest decision per step.
final class CycleGraphIndex {
  const CycleGraphIndex({
    required this.outgoing,
    required this.byId,
    required this.byStep,
    required this.latest,
  });

  final Map<String, List<int>> outgoing;
  final Map<String, CycleGraphNodeData> byId;
  final Map<int, CycleGraphNodeData> byStep;
  final Map<int, CycleDecisionData> latest;
}

({
  List<CycleEdgeState> edgeStates,
  Set<String> onPath,
  TakenBranches takenBranchByNode,
})
cycleGraphMarkTakenPaths({
  required List<CycleGraphEdgeData> edges,
  required CycleGraphIndex index,
  required List<String> anchors,
  required CycleGraphNodeData? currentNode,
  required List<int> visitedSteps,
}) {
  final outgoing = index.outgoing;
  final byId = index.byId;
  final byStep = index.byStep;
  final latest = index.latest;
  final edgeStates = List<CycleEdgeState>.filled(
    edges.length,
    CycleEdgeState.upcoming,
  );
  final onPath = anchors.toSet();
  var takenBranchByNode = const TakenBranches.empty();

  List<int>? pathBetween(String fromId, String toId) {
    if (fromId == toId) return const [];
    final parent = <String, (int, String)>{};
    final seen = <String>{fromId};
    final queue = <String>[fromId];
    while (queue.isNotEmpty) {
      final id = queue.removeAt(0);
      for (final i in outgoing[id] ?? const <int>[]) {
        final to = edges[i].to;
        if (seen.contains(to)) continue;
        final target = byId[to]!;
        if (to != toId &&
            (cycleStageKinds.contains(target.kind) || target.kind == 'trigger')) {
          continue;
        }
        seen.add(to);
        parent[to] = (i, id);
        if (to == toId) {
          final path = <int>[];
          var cursor = toId;
          while (cursor != fromId) {
            final step = parent[cursor]!;
            path.insert(0, step.$1);
            cursor = step.$2;
          }
          return path;
        }
        queue.add(to);
      }
    }
    return null;
  }

  void markPath(List<int> path, bool intoCurrent) {
    for (var position = 0; position < path.length; position++) {
      final i = path[position];
      onPath.add(edges[i].from);
      onPath.add(edges[i].to);
      edgeStates[i] = intoCurrent && position == path.length - 1
          ? CycleEdgeState.current
          : CycleEdgeState.taken;
      final branch = edges[i].branch;
      if (branch != null && position == 0) {
        takenBranchByNode = takenBranchByNode.withBranch(edges[i].from, branch);
      }
    }
  }

  for (var i = 0; i + 1 < anchors.length; i++) {
    final path = pathBetween(anchors[i], anchors[i + 1]);
    if (path != null) {
      markPath(path, currentNode != null && anchors[i + 1] == currentNode.id);
    }
  }

  for (final stepNo in visitedSteps) {
    final side = latest[stepNo]?.branchSide;
    final node = byStep[stepNo];
    if (side == null || node == null) continue;
    takenBranchByNode = takenBranchByNode.withBranch(node.id, side);
    for (final i in outgoing[node.id] ?? const <int>[]) {
      if (edges[i].branch == side && edgeStates[i] == CycleEdgeState.upcoming) {
        edgeStates[i] = CycleEdgeState.taken;
        onPath.add(edges[i].to);
      }
    }
  }
  return (
    edgeStates: edgeStates,
    onPath: onPath,
    takenBranchByNode: takenBranchByNode,
  );
}
