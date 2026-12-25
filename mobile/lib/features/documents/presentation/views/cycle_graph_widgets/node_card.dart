part of '../cycle_graph.dart';

class _NodeCard extends StatelessWidget {
  const _NodeCard({
    required this.node,
    required this.label,
    required this.subLine,
    required this.takenSide,
    required this.pulse,
    required this.t,
  });
  final CycleGraphNodeData node;
  final String label;
  final String subLine;
  final String? takenSide;
  final double pulse;
  final Strings t;

  @override
  Widget build(BuildContext context) => _buildImpl(context);
}
