part of '../onboarding_screen.dart';

class _OnboardingTourScreenState extends State<OnboardingTourScreen> {
  int _step = 0;

  @override
  Widget build(BuildContext context) {
    final steps = onboardingStepsFor(widget.me);
    return _TourView(
      me: widget.me,
      steps: steps,
      step: _step,
      busy: false,
      onNext: () => setState(() => _step++),
      onBack: () => setState(() => _step--),
      onFinish: () => Navigator.of(context).pop(),
    );
  }
}
