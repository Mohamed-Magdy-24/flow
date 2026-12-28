import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/onboarding/domain/onboarding_steps.dart';
import 'package:flow_mobile/features/onboarding/presentation/cubit/onboarding_cubit.dart';
import 'package:flow_mobile/features/onboarding/presentation/views/onboarding_screen_widgets/tour_view.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';

/// What the gate draws for one [OnboardingState], failure already worded.
typedef OnboardingGateView = ({
  OnboardingPhase phase,
  String? failureMessage,
  MeAccount? me,
  List<OnboardingStep> steps,
  int step,
  bool busy,
});

/// Wraps the desk on sign-in: the welcome tour for a first sign-in, the
/// desk itself once `onboardingCompletedAt` is stamped. Loading is the
/// Flow mark alone, no text.
class OnboardingGate extends StatelessWidget {
  const OnboardingGate({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => OnboardingCubit(
      context.read<ProfileRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: OnboardingGateBody(child: child),
  );
}

class OnboardingGateBody extends StatelessWidget {
  const OnboardingGateBody({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return BlocSelector<OnboardingCubit, OnboardingState, OnboardingGateView>(
      selector: (state) => (
        phase: state.phase,
        failureMessage: state.failure?.sentence(t),
        me: state.me,
        steps: state.steps,
        step: state.step,
        busy: state.busy,
      ),
      builder: (context, view) =>
          OnboardingPhaseView(strings: t, view: view, child: child),
    );
  }
}

/// One phase of the gate: loading mark, failure with retry, the tour, or
/// the desk itself.
class OnboardingPhaseView extends StatelessWidget {
  const OnboardingPhaseView({
    super.key,
    required this.strings,
    required this.view,
    required this.child,
  });

  final Strings strings;
  final OnboardingGateView view;
  final Widget child;

  @override
  Widget build(BuildContext context) => switch (view.phase) {
    OnboardingPhase.loading => Scaffold(
      body: FlowLoadingView(size: flowScreenMarkSize(context)),
    ),
    OnboardingPhase.failed => Scaffold(
      body: Padding(
        padding: EdgeInsets.all(FlowResponsive.of(context).pagePad),
        child: Center(
          child: FlowFailed(
            message: view.failureMessage!,
            onRetry: () => context.read<OnboardingCubit>().load(),
            retryLabel: strings('retry'),
          ),
        ),
      ),
    ),
    OnboardingPhase.done => child,
    OnboardingPhase.tour => TourView(
      me: view.me!,
      steps: view.steps,
      step: view.step,
      busy: view.busy,
      onNext: () => context.read<OnboardingCubit>().next(),
      onBack: () => context.read<OnboardingCubit>().back(),
      onFinish: () => context.read<OnboardingCubit>().finish(),
    ),
  };
}
