part of '../onboarding_screen.dart';

class _OnboardingTourBody extends StatelessWidget {
  const _OnboardingTourBody({required this.me});
  final PayloadDto me;

  @override
  Widget build(BuildContext context) {
    final steps = onboardingStepsFor(me);
    return BlocSelector<OnboardingTourCubit, int, int>(selector: (state) => state, builder: (context, step) => _TourView(
        me: me,
        steps: steps,
        step: step,
        onNext: () => context.read<OnboardingTourCubit>().next(),
        onBack: () => context.read<OnboardingTourCubit>().back(),
        busy: false,
        onFinish: () => Navigator.of(context).pop(),
      ),
    );
  }
}
