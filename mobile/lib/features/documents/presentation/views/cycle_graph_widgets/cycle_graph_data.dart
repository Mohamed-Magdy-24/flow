part of '../cycle_graph.dart';

class CycleGraphData {
  const CycleGraphData({
    required this.nodes,
    required this.edges,
    required this.takenBranchByNode,
  });
  final List<CycleGraphNodeData> nodes;
  final List<CycleGraphEdgeData> edges;
  final Map<String, String> takenBranchByNode;
}
