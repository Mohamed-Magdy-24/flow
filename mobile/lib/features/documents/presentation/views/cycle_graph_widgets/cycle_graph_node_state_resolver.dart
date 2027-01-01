import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_editor_dto.dart';

CycleNodeStates cycleGraphNodeStates({
  required List<CycleGraphNodeData> nodes,
  required bool draft,
  required bool inReview,
  required bool finished,
  required bool returnedPaper,
  required Set<int> visited,
  required Set<int> returnedSteps,
  required CycleGraphNodeData? currentNode,
  required Set<String>? aheadOfCurrent,
  required Set<String> onPath,
}) {
  final nodeStates = <String, CycleNodeState>{};
  for (final node in nodes) {
    if (node.kind == 'trigger') {
      nodeStates[node.id] = draft
          ? CycleNodeState.current
          : CycleNodeState.completed;
    } else if (cycleStageKinds.contains(node.kind) && node.stepNo != null) {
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
  return CycleNodeStates(nodeStates);
}

void cycleGraphMarkNotTakenEdges({
  required List<CycleGraphEdgeData> edges,
  required List<CycleEdgeState> edgeStates,
  required TakenBranches takenBranchByNode,
  required CycleNodeStates nodeStates,
}) {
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
}
