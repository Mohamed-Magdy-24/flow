import 'package:material_ui/material_ui.dart';

/// A dashboard number that counts up once, from zero, when it first paints.
/// The web dashboard does the same over 900ms; the phone reads better a
/// little quicker, so this one settles in 600ms.
class HomeCountUp extends StatelessWidget {
  const HomeCountUp(
    this.value, {
    super.key,
    required this.style,
    this.textDirection,
  });

  final int value;
  final TextStyle style;
  final TextDirection? textDirection;

  static const Duration settle = Duration(milliseconds: 600);

  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
    tween: Tween<double>(begin: 0, end: value.toDouble()),
    duration: settle,
    curve: Curves.easeOutCubic,
    builder: (context, shown, _) => Text(
      '${shown.round()}',
      textDirection: textDirection,
      style: style,
    ),
  );
}
