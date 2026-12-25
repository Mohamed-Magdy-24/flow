part of '../cycle_graph.dart';

class CycleGraphStates {
  const CycleGraphStates(
    this.nodeStates,
    this.edgeStates,
    this.takenBranchByNode,
  );
  final Map<String, CycleNodeState> nodeStates;
  final List<CycleEdgeState> edgeStates;
  final Map<String, String> takenBranchByNode;
}
