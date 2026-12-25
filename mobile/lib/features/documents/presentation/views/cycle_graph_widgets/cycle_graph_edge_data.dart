part of '../cycle_graph.dart';

class CycleGraphEdgeData {
  const CycleGraphEdgeData({
    required this.from,
    required this.to,
    required this.branch,
    required this.state,
  });
  final String from;
  final String to;

  /// 'true' or 'false' when this wire is one side of a condition, else null.
  final String? branch;
  final CycleEdgeState state;

  CycleGraphEdgeData withState(CycleEdgeState next) =>
      CycleGraphEdgeData(from: from, to: to, branch: branch, state: next);
}
