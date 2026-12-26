part of '../onboarding_screen.dart';

/// The same tour, replayed from the Guide. No server stamp: it was already
/// answered, this is just the walkthrough again. Step state lives in
/// [OnboardingTourCubit]; this screen is stateless.
class OnboardingTourScreen extends StatelessWidget {
  const OnboardingTourScreen({super.key, required this.me});
  final PayloadDto me;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (_) => OnboardingTourCubit(),
    child: _OnboardingTourBody(me: me),
  );
}
