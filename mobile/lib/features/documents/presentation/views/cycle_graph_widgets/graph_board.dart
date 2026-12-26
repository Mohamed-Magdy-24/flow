part of '../cycle_graph.dart';

class _GraphBoard extends StatefulWidget {
  const _GraphBoard({
    required this.doc,
    required this.graph,
    required this.t,
    required this.height,
    required this.expandable,
  });
  final PayloadDto doc;
  final CycleGraphData graph;
  final Strings t;
  final double height;
  final bool expandable;

  @override
  State<_GraphBoard> createState() => _GraphBoardState();
}
