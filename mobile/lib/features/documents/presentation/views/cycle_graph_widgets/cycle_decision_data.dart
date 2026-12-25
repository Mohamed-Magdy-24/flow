part of '../cycle_graph.dart';

class CycleDecisionData {
  const CycleDecisionData({
    required this.stepNo,
    required this.revision,
    required this.decision,
    required this.decidedAt,
    required this.branchSide,
  });
  final int stepNo;
  final int revision;
  final String? decision;
  final DateTime? decidedAt;
  final String? branchSide;
}
