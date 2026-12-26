part of '../brand_widgets.dart';

class _FlowRefreshIndicatorState extends State<FlowRefreshIndicator> {
  static const _threshold = 64.0;
  static const _markSize = 56.0;

  double _pull = 0;
  bool _refreshing = false;

  bool get _armed => _pull >= _threshold;

  void _setPull(double value) {
    final next = value.clamp(0.0, _threshold * 1.5);
    if (next != _pull) setState(() => _pull = next);
  }

  Future<void> _refresh() async {
    if (_refreshing) return;
    setState(() {
      _refreshing = true;
      _pull = _threshold;
    });
    try {
      await widget.onRefresh();
    } finally {
      if (mounted) {
        setState(() {
          _refreshing = false;
          _pull = 0;
        });
      }
    }
  }

  bool _onNotification(ScrollNotification notification) {
    if (notification.depth != 0 || notification.metrics.axis != Axis.vertical) {
      return false;
    }
    if (_refreshing) return false;
    if (notification is OverscrollNotification && notification.overscroll < 0) {
      // Clamping physics (Android): each drag past the top edge reports here.
      _setPull(_pull - notification.overscroll);
    } else if (notification is ScrollUpdateNotification &&
        notification.metrics.pixels < 0) {
      // Bouncing physics (iOS): the offset itself goes negative.
      _setPull(-notification.metrics.pixels);
    } else if (notification is ScrollEndNotification) {
      if (_armed) {
        unawaited(_refresh());
      } else {
        _setPull(0);
      }
    }
    return false;
  }

  @override
  Widget build(BuildContext context) {
    final progress = (_pull / _threshold).clamp(0.0, 1.0);
    return NotificationListener<ScrollNotification>(
      onNotification: _onNotification,
      child: Stack(
        children: [
          widget.child,
          if (_pull > 0)
            Positioned(
              top: Tk.s2,
              left: 0,
              right: 0,
              child: IgnorePointer(
                child: Center(
                  child: Opacity(
                    opacity: progress,
                    child: FlowLoading(
                      size: _markSize * (0.5 + 0.5 * progress),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// Draws the mark in a unit square, scaled to the paint size.
///
/// Geometry: the paper spans x 0.38-0.62, y 0.325-0.675 with a 0.065 accent
/// folded corner, three muted lines and the check badge centred at
/// (0.5, 0.64); the faint solid outer ring (radius 0.42) carries all eight
/// nodes — cardinals radius 0.037, diagonals 0.023, the top-end diagonal in
/// accent — and the dashed accent inner ring sits at radius 0.355. A null
/// [phase] is the still logo; a phase in [0, 1) is one loading loop.
