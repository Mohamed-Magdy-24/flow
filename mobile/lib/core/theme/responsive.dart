import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/tokens.dart';

/// How much room a screen has, in the product's own steps. A screen asks the frame, never a
/// raw pixel count, so phone, foldable and tablet agree without being told to.
final class FlowResponsive {
  const FlowResponsive._(this._width);

  factory FlowResponsive.of(BuildContext context) =>
      FlowResponsive._(MediaQuery.sizeOf(context).width);

  final double _width;

  /// A phone in portrait: one column, the tightest frame padding.
  bool get isCompact => _width < Tk.bpMedium;

  /// A foldable or portrait tablet: the frame breathes, lists still run the width.
  bool get isMedium => _width >= Tk.bpMedium && _width < Tk.bpExpanded;

  /// A landscape tablet or desktop window: content centres at a readable measure.
  bool get isExpanded => _width >= Tk.bpExpanded;

  /// Frame padding for a screen's scroll body: 16 on a phone, 24 then 32 as room allows —
  /// the same ramp the web page padding climbs.
  double get pagePad => isCompact
      ? Tk.s4
      : isMedium
      ? Tk.s6
      : Tk.s8;

  /// The drawer never takes the whole of a small phone: at most 84% of the width, the same
  /// share the web drawer takes, and never more than its drawn measure.
  double get drawerWidth => math.min(Tk.drawerWidth, _width * 0.84);
}

/// Centres a screen's body at [Tk.contentMax] on an expanded frame and leaves it full width
/// below that, so a tablet list reads as a sheet on the canvas instead of stretching edge
/// to edge. Wrap the scroll body, not the scaffold: bars and drawers keep the full width.
class FlowContent extends StatelessWidget {
  const FlowContent({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => Align(
    alignment: Alignment.topCenter,
    child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: Tk.contentMax),
      child: child,
    ),
  );
}
