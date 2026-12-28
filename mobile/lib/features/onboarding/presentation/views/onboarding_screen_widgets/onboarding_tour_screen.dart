import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/features/onboarding/domain/onboarding_steps.dart';
import 'package:flow_mobile/features/onboarding/presentation/cubit/onboarding_tour_cubit.dart';
import 'package:flow_mobile/features/onboarding/presentation/views/onboarding_screen_widgets/tour_view.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';

/// The same tour, replayed from the Guide. No server stamp: it was already
/// answered, this is just the walkthrough again. Step state lives in
/// [OnboardingTourCubit]; this screen is stateless.
class OnboardingTourScreen extends StatelessWidget {
  const OnboardingTourScreen({super.key, required this.me});
  final MeAccount me;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (_) => OnboardingTourCubit(),
    child: OnboardingTourBody(me: me),
  );
}

class OnboardingTourBody extends StatelessWidget {
  OnboardingTourBody({super.key, required this.me})
    : steps = onboardingStepsFor(me);

  final MeAccount me;
  final List<OnboardingStep> steps;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<OnboardingTourCubit, int, int>(
        selector: (state) => state,
        builder: (context, step) => TourView(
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
