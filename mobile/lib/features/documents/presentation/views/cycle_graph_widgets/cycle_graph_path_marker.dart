import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_dto.dart';

({
  List<CycleEdgeState> edgeStates,
  Set<String> onPath,
  Map<String, String> takenBranchByNode,
})
cycleGraphMarkTakenPaths({
  required List<CycleGraphEdgeData> edges,
  required Map<String, List<int>> outgoing,
  required Map<String, CycleGraphNodeData> byId,
  required Map<int, CycleGraphNodeData> byStep,
  required List<String> anchors,
  required CycleGraphNodeData? currentNode,
  required List<int> visitedSteps,
  required Map<int, CycleDecisionData> latest,
}) {
  final edgeStates = List<CycleEdgeState>.filled(
    edges.length,
    CycleEdgeState.upcoming,
  );
  final onPath = anchors.toSet();
  final takenBranchByNode = <String, String>{};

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
            (target.kind == 'approval' || target.kind == 'trigger')) {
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
        takenBranchByNode[edges[i].from] = branch;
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
    takenBranchByNode[node.id] = side;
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
