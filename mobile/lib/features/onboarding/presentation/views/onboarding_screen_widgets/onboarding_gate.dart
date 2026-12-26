part of '../onboarding_screen.dart';

class OnboardingGate extends StatelessWidget {
  const OnboardingGate({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => OnboardingCubit(
      context.read<ProfileRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: BlocSelector<OnboardingCubit, OnboardingState, OnboardingState>(selector: (state) => state, builder: (context, state) {
        final t = context.watch<LocaleCubit>().state;
        return switch (state.phase) {
          OnboardingPhase.loading => Scaffold(
            body: FlowLoadingView(size: flowScreenMarkSize(context)),
          ),
          OnboardingPhase.failed => Scaffold(
            body: Padding(
              padding: EdgeInsets.all(context.pagePad),
              child: Center(
                child: FlowFailed(
                  message: state.failure!.sentence(t),
                  onRetry: () => context.read<OnboardingCubit>().load(),
                  retryLabel: t('retry'),
                ),
              ),
            ),
          ),
          OnboardingPhase.done => child,
          OnboardingPhase.tour => _TourView(
            me: state.me!,
            steps: state.steps,
            step: state.step,
            busy: state.busy,
            onNext: () => context.read<OnboardingCubit>().next(),
            onBack: () => context.read<OnboardingCubit>().back(),
            onFinish: () => context.read<OnboardingCubit>().finish(),
          ),
        };
      },
    ),
  );
}
