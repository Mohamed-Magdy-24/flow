part of '../cycle_graph.dart';

class _GraphBoardState extends State<_GraphBoard>
    with SingleTickerProviderStateMixin {
  final TransformationController _transform = TransformationController();
  late final AnimationController _pulse = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1600),
  )..repeat();
  String? _fittedFor;
  Size _viewport = Size.zero;

  @override
  void dispose() {
    _transform.dispose();
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => _buildImpl(context);

  bool get _isMounted => mounted;
}
