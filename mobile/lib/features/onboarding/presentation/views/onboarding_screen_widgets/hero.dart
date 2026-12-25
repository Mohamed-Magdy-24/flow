part of '../onboarding_screen.dart';

/// The large animated document and its orbit, with the step's chips
/// floating around it. Decorative: the title and body carry the meaning,
/// so the hero stays out of the semantics tree.
class _Hero extends StatelessWidget {
  const _Hero({
    required this.size,
    required this.drift,
    required this.step,
    required this.stepIcon,
    required this.t,
  });
  final double size;
  final Animation<double> drift;
  final int step;
  final IconData stepIcon;
  final Strings t;

  @override
  Widget build(BuildContext context) => _buildImpl(context);
}
