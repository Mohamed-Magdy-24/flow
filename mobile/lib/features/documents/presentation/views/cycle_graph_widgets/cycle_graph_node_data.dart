part of '../cycle_graph.dart';

class CycleGraphNodeData {
  const CycleGraphNodeData({
    required this.id,
    required this.kind,
    required this.label,
    required this.posX,
    required this.posY,
    required this.ownerName,
    required this.ownerRole,
    required this.stepNo,
    required this.hasCondition,
    required this.requiresSignature,
    required this.state,
  });
  final String id;
  final String kind;
  final String label;
  final double posX;
  final double posY;
  final String? ownerName;
  final String? ownerRole;
  final int? stepNo;
  final bool hasCondition;
  final bool requiresSignature;
  final CycleNodeState state;

  CycleGraphNodeData withState(CycleNodeState next) => CycleGraphNodeData(
    id: id,
    kind: kind,
    label: label,
    posX: posX,
    posY: posY,
    ownerName: ownerName,
    ownerRole: ownerRole,
    stepNo: stepNo,
    hasCondition: hasCondition,
    requiresSignature: requiresSignature,
    state: next,
  );
}
