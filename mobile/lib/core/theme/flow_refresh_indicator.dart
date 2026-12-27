import 'dart:async';

import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/flow_logo.dart';
import 'package:flow_mobile/core/theme/tokens.dart';

/// Pull-to-refresh wearing the same mark instead of the platform spinner.
///
/// Wraps a scrollable [child]; pulling past the top edge grows the mark, and
/// releasing past the threshold runs [onRefresh] with the mark held at full
/// size until the future completes. Only the outermost scrollable counts
/// (`depth == 0`), so a nested list never triggers a refresh of the page.
class FlowRefreshIndicator extends StatefulWidget {
  const FlowRefreshIndicator({
    super.key,
    required this.onRefresh,
    required this.child,
  });

  final Future<void> Function() onRefresh;
  final Widget child;

  @override
  State<FlowRefreshIndicator> createState() => _FlowRefreshIndicatorState();
}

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
