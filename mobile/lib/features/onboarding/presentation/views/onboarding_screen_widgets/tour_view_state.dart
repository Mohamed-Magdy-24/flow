part of '../onboarding_screen.dart';

class _TourViewState extends State<_TourView>
    with SingleTickerProviderStateMixin {
  /// One slow breath for the aurora and the chips. Full motion always,
  /// like the rest of the app; disposed with the tour.
  late final AnimationController _drift = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 7),
  )..repeat(reverse: true);

  @override
  void dispose() {
    _drift.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => _buildImpl(context);
}
