import 'package:flow_mobile/core/l10n/strings.dart';

/// Where one node of the cycle stands for this paper. Each state
/// carries the translation key its legend and sub-line print.
enum CycleNodeState {
  completed('flow.graphCompleted'),
  current('flow.graphCurrent'),
  upcoming('flow.graphUpcoming'),
  notTaken('flow.graphNotTaken'),
  returned('flow.returned');

  const CycleNodeState(this.labelKey);

  final String labelKey;

  static CycleNodeState fromWire(Object? raw) => switch (raw) {
    'completed' => CycleNodeState.completed,
    'current' => CycleNodeState.current,
    'not_taken' => CycleNodeState.notTaken,
    'returned' => CycleNodeState.returned,
    _ => CycleNodeState.upcoming,
  };
}

/// Where one wire of the cycle stands for this paper.
enum CycleEdgeState {
  taken,
  current,
  upcoming,
  notTaken;

  static CycleEdgeState fromWire(Object? raw) => switch (raw) {
    'taken' => CycleEdgeState.taken,
    'current' => CycleEdgeState.current,
    'not_taken' => CycleEdgeState.notTaken,
    _ => CycleEdgeState.upcoming,
  };
}

/// One drawn node of the cycle canvas, with this paper's place on it.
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

  /// The name printed on the node: its owner when it has one, else its
  /// translated label or role, else the label as drawn.
  String labelFor(Strings t) {
    final owner = ownerName;
    if (owner != null && owner.isNotEmpty) return Strings.iso(owner);
    if (label.startsWith('canvas.')) return t(label);
    final role = ownerRole;
    if (role != null && label == role) {
      final named = t('roles.$role');
      return named == 'roles.$role' ? role : named;
    }
    return label;
  }
}

/// One drawn wire of the cycle canvas.
class CycleGraphEdgeData {
  const CycleGraphEdgeData({
    required this.from,
    required this.to,
    required this.branch,
    required this.state,
  });

  final String from;
  final String to;

  /// 'true' or 'false' when this wire is one side of a condition,
  /// else null.
  final String? branch;
  final CycleEdgeState state;

  CycleGraphEdgeData withState(CycleEdgeState next) =>
      CycleGraphEdgeData(from: from, to: to, branch: branch, state: next);
}

/// Which side of each condition the paper took, by node id.
final class TakenBranches {
  const TakenBranches([this._byNode = const {}]);

  const TakenBranches.empty() : _byNode = const {};

  final Map<String, String> _byNode;

  String? operator [](String nodeId) => _byNode[nodeId];

  bool contains(String nodeId) => _byNode.containsKey(nodeId);

  TakenBranches withBranch(String nodeId, String branch) =>
      TakenBranches({..._byNode, nodeId: branch});

  Map<String, String> toJson() => Map.of(_byNode);

  @override
  bool operator ==(Object other) =>
      other is TakenBranches &&
      other._byNode.length == _byNode.length &&
      _byNode.entries.every((e) => other._byNode[e.key] == e.value);

  @override
  int get hashCode => Object.hashAllUnordered(
    _byNode.entries.map((e) => Object.hash(e.key, e.value)),
  );
}

/// Where every node stands for this paper, by node id.
final class CycleNodeStates {
  const CycleNodeStates([this._byNode = const {}]);

  final Map<String, CycleNodeState> _byNode;

  CycleNodeState? operator [](String nodeId) => _byNode[nodeId];
}

/// The graph to draw for one paper.
class CycleGraphData {
  const CycleGraphData({
    required this.nodes,
    required this.edges,
    required this.takenBranchByNode,
  });

  final List<CycleGraphNodeData> nodes;
  final List<CycleGraphEdgeData> edges;
  final TakenBranches takenBranchByNode;

  CycleGraphNodeData? get currentNode =>
      nodes.where((node) => node.state == CycleNodeState.current).firstOrNull;
}

/// One decision the paper really took, for deriving graph states.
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

/// Where the paper stands on the drawn graph, per node and per wire.
class CycleGraphStates {
  const CycleGraphStates(
    this.nodeStates,
    this.edgeStates,
    this.takenBranchByNode,
  );

  final CycleNodeStates nodeStates;
  final List<CycleEdgeState> edgeStates;
  final TakenBranches takenBranchByNode;
}
