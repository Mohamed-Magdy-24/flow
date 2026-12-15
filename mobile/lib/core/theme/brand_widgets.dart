import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/tokens.dart';

/// The Flow logo from web/public/favicon.svg, drawn natively (white tile, chat bubble, star).
class FlowLogo extends StatelessWidget {
  const FlowLogo({super.key, this.size = 56});
  final double size;
  @override
  Widget build(BuildContext context) => SizedBox(width: size, height: size, child: CustomPaint(painter: _LogoPainter()));
}

class _LogoPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final k = size.width / 128;
    canvas.scale(k);
    final tile = RRect.fromRectAndRadius(const Rect.fromLTWH(4, 4, 120, 120), const Radius.circular(30));
    canvas.drawRRect(tile, Paint()..color = Colors.white);
    canvas.drawRRect(tile, Paint()..color = const Color(0x24000000)..style = PaintingStyle.stroke..strokeWidth = 2);
    const ink = Color(0xFF101013);
    canvas.drawRRect(RRect.fromRectAndRadius(const Rect.fromLTWH(36, 40, 56, 42), const Radius.circular(9)), Paint()..color = ink..style = PaintingStyle.stroke..strokeWidth = 7);
    canvas.drawPath(Path()..moveTo(54, 79)..relativeLineTo(15, 0)..relativeLineTo(-15, 17)..close(), Paint()..color = ink);
    const pts = [64.0, 47.5, 66.8, 55.1, 74.9, 55.4, 68.6, 60.5, 70.8, 68.3, 64.0, 63.8, 57.2, 68.3, 59.4, 60.5, 53.1, 55.4, 61.2, 55.1];
    final star = Path()..moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) {
      star.lineTo(pts[i], pts[i + 1]);
    }
    canvas.drawPath(star..close(), Paint()..color = ink);
  }

  @override
  bool shouldRepaint(covariant CustomPainter old) => false;
}

/// Web "pageIn": fade and rise 10px over 320ms with the standard easing.
class PageIn extends StatelessWidget {
  const PageIn({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: 1),
        // Reduced motion: somebody who asked their system for less movement
        // gets the page at once — the screen is simply there, the same
        // promise the web's reduced-motion tokens keep.
        duration: MediaQuery.disableAnimationsOf(context) ? Duration.zero : Tk.dSlow,
        curve: Tk.ease,
        child: child,
        builder: (context, v, c) => Opacity(opacity: v, child: Transform.translate(offset: Offset(0, 10 * (1 - v)), child: c)),
      );
}
