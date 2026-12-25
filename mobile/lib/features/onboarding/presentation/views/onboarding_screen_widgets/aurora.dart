part of '../onboarding_screen.dart';

/// The aurora: a role-only gradient wash with three soft colour fields
/// drifting slowly behind the glass. Alpha is stronger on the dark
/// appearance, where the same roles sit on a near-black canvas.
class _Aurora extends StatelessWidget {
  const _Aurora({required this.drift});
  final Animation<double> drift;

  @override
  Widget build(BuildContext context) => _buildImpl(context);
}
