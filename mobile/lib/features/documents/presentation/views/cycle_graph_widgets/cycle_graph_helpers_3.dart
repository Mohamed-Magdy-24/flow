part of '../cycle_graph.dart';

List<PayloadDto> _maps(Object? value) => (value as List<dynamic>? ?? const [])
    .whereType<Map<String, Object?>>()
    .map((e) => PayloadDto.fromDynamic(e))
    .toList();

CycleNodeState _nodeState(Object? raw) => switch (raw) {
  'completed' => CycleNodeState.completed,
  'current' => CycleNodeState.current,
  'not_taken' => CycleNodeState.notTaken,
  'returned' => CycleNodeState.returned,
  _ => CycleNodeState.upcoming,
};

CycleEdgeState _edgeState(Object? raw) => switch (raw) {
  'taken' => CycleEdgeState.taken,
  'current' => CycleEdgeState.current,
  'not_taken' => CycleEdgeState.notTaken,
  _ => CycleEdgeState.upcoming,
};
