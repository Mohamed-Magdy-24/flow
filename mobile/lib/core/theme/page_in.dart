import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/tokens.dart';

class PageIn extends StatelessWidget {
  const PageIn({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
    tween: Tween(begin: 0, end: 1),
    // Motion is always full, the same promise the web's motion tokens keep.
    duration: Tk.dSlow,
    curve: Tk.ease,
    child: child,
    builder: (context, v, c) => Opacity(
      opacity: v,
      child: Transform.translate(offset: Offset(0, 10 * (1 - v)), child: c),
    ),
  );
}
