part of '../cycle_graph.dart';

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
    if (n.kind == 'approval' && n.stepNo != null) {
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

  final finished = status == 'APPROVED' || status == 'PAID';
  final inReview = status == 'IN_REVIEW';
  final draft = status == 'DRAFT';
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

  final edgeStates = List<CycleEdgeState>.filled(
    edges.length,
    CycleEdgeState.upcoming,
  );
  final onPath = anchors.toSet();
  final takenBranchByNode = <String, String>{};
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

  // The side the engine recorded when a condition stage decided is ground truth.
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

  // A finished paper whose last stage is a condition took the side that ends the cycle,
  // claimed only when exactly one side fits.
  if (finished && anchors.isNotEmpty) {
    final last = byId[anchors.last]!;
    final sides = (outgoing[last.id] ?? const <int>[])
        .where((i) => edges[i].branch != null)
        .toList();
    if (sides.isNotEmpty && !takenBranchByNode.containsKey(last.id)) {
      final ending = sides.where((i) {
        final downstream = reachableFrom(edges[i].to);
        return !downstream.any((id) {
          final node = byId[id]!;
          return node.kind == 'approval' &&
              node.stepNo != null &&
              !visited.contains(node.stepNo);
        });
      }).toList();
      if (ending.length == 1) {
        final i = ending.single;
        takenBranchByNode[last.id] = edges[i].branch!;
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
  final nodeStates = <String, CycleNodeState>{};
  for (final node in nodes) {
    if (node.kind == 'trigger') {
      nodeStates[node.id] = draft
          ? CycleNodeState.current
          : CycleNodeState.completed;
    } else if (node.kind == 'approval' && node.stepNo != null) {
      if (currentNode != null && node.id == currentNode.id) {
        nodeStates[node.id] = CycleNodeState.current;
      } else if (visited.contains(node.stepNo)) {
        nodeStates[node.id] = CycleNodeState.completed;
      } else if (returnedPaper && returnedSteps.contains(node.stepNo)) {
        nodeStates[node.id] = CycleNodeState.returned;
      } else if (finished) {
        nodeStates[node.id] = CycleNodeState.notTaken;
      } else if (inReview &&
          aheadOfCurrent != null &&
          !aheadOfCurrent.contains(node.id)) {
        nodeStates[node.id] = CycleNodeState.notTaken;
      } else {
        nodeStates[node.id] = CycleNodeState.upcoming;
      }
    } else if (onPath.contains(node.id) && !draft) {
      nodeStates[node.id] = CycleNodeState.completed;
    } else if (finished) {
      nodeStates[node.id] = CycleNodeState.notTaken;
    } else if (inReview &&
        aheadOfCurrent != null &&
        !aheadOfCurrent.contains(node.id)) {
      nodeStates[node.id] = CycleNodeState.notTaken;
    } else {
      nodeStates[node.id] = CycleNodeState.upcoming;
    }
  }

  for (var i = 0; i < edges.length; i++) {
    if (edgeStates[i] == CycleEdgeState.taken ||
        edgeStates[i] == CycleEdgeState.current) {
      continue;
    }
    final taken = takenBranchByNode[edges[i].from];
    if (edges[i].branch != null && taken != null && edges[i].branch != taken) {
      edgeStates[i] = CycleEdgeState.notTaken;
    } else if (nodeStates[edges[i].to] == CycleNodeState.notTaken ||
        nodeStates[edges[i].from] == CycleNodeState.notTaken) {
      edgeStates[i] = CycleEdgeState.notTaken;
    }
  }

  return CycleGraphStates(nodeStates, edgeStates, takenBranchByNode);
}
