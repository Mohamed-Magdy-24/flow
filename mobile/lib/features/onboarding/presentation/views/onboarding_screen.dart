import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/onboarding/domain/onboarding_steps.dart';
import 'package:flow_mobile/features/onboarding/presentation/cubit/onboarding_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_targets.dart';

/// Wraps the desk on sign-in: the welcome tour for a first sign-in, the
/// desk itself once `onboardingCompletedAt` is stamped. Loading is the
/// Flow mark alone, no text.
class OnboardingGate extends StatelessWidget {
  const OnboardingGate({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => OnboardingCubit(
            context.read<ProfileRepository>(), context.read<NoticeCubit>()),
        child: BlocBuilder<OnboardingCubit, OnboardingState>(
          builder: (context, state) {
            final t = context.watch<LocaleCubit>().state;
            return switch (state.phase) {
              OnboardingPhase.loading => Scaffold(
                  body: Center(
                      child: FlowLoading(size: flowScreenMarkSize(context)))),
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

/// The same tour, replayed from the Guide. No server stamp: it was already
/// answered, this is just the walkthrough again.
class OnboardingTourScreen extends StatefulWidget {
  const OnboardingTourScreen({super.key, required this.me});
  final JsonMap me;
  @override
  State<OnboardingTourScreen> createState() => _OnboardingTourScreenState();
}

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

IconData _stepIcon(String id) => switch (id) {
      'documents' => LucideIcons.fileText,
      'approvals' => LucideIcons.squareCheck,
      'account' => LucideIcons.userCog,
      'notifications' => LucideIcons.bellRing,
      'locations' => LucideIcons.mapPin,
      'people' => LucideIcons.users,
      'types' => LucideIcons.fileCog,
      'integrations' => LucideIcons.plug,
      'guide' => LucideIcons.bookOpen,
      _ => LucideIcons.sparkles,
    };

/// Welcome screens (next, next) flowing into the setup tutorial: each
/// setup step can open its configure screen mid-tour and come back to the
/// same step. Skip and Finish are the same answer.
class _TourView extends StatelessWidget {
  const _TourView({
    required this.me,
    required this.steps,
    required this.step,
    required this.busy,
    required this.onNext,
    required this.onBack,
    required this.onFinish,
  });
  final JsonMap me;
  final List<OnboardingStep> steps;
  final int step;
  final bool busy;
  final VoidCallback onNext;
  final VoidCallback onBack;
  final VoidCallback onFinish;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final current = steps[step];
    final isLast = step == steps.length - 1;
    final target = guideTargetScreen(current.target, me);
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: EdgeInsets.fromLTRB(
              context.pagePad, Tk.s5, context.pagePad, Tk.s5),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(children: [
                const FlowLogo(size: 36),
                const SizedBox(width: Tk.s3),
                Text(
                  Strings.ltr(t('onboarding.stepOf')
                      .replaceAll('{step}', '${step + 1}')
                      .replaceAll('{total}', '${steps.length}')),
                  style: flowText(Tk.tXs, color: Palette.muted),
                ),
                const Spacer(),
                if (!isLast)
                  TextButton(
                    onPressed: busy ? null : onFinish,
                    child: Text(t('onboarding.skip')),
                  ),
              ]),
              const SizedBox(height: Tk.s4),
              Row(children: [
                for (var i = 0; i < steps.length; i++) ...[
                  if (i > 0) const SizedBox(width: Tk.s1),
                  Expanded(
                    child: Container(
                      height: Tk.s1,
                      decoration: BoxDecoration(
                        color: i <= step ? Palette.accent : Palette.rule,
                        borderRadius: BorderRadius.circular(Tk.rPill),
                      ),
                    ),
                  ),
                ],
              ]),
              Expanded(
                child: Center(
                  child: SingleChildScrollView(
                    child: PageIn(
                      key: ValueKey(current.id),
                      child: FlowCard(
                        padding: const EdgeInsets.all(Tk.s6),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Container(
                              width: Tk.s12,
                              height: Tk.s12,
                              alignment: Alignment.center,
                              decoration: BoxDecoration(
                                color: Palette.accentSoft,
                                border: Border.all(color: Palette.accentLine),
                                borderRadius:
                                    BorderRadius.circular(Tk.rLg),
                              ),
                              child: Icon(_stepIcon(current.id),
                                  size: 24, color: Palette.accent),
                            ),
                            const SizedBox(height: Tk.s4),
                            Text(t(current.titleKey),
                                style: flowText(Tk.t2xl,
                                    w: FontWeight.w600, height: 1.2)),
                            const SizedBox(height: Tk.s3),
                            Text(t(current.bodyKey),
                                style: flowText(Tk.tMd,
                                    color: Palette.muted, height: 1.6)),
                            if (target != null) ...[
                              const SizedBox(height: Tk.s4),
                              OutlinedButton.icon(
                                onPressed: busy
                                    ? null
                                    : () => Navigator.of(context)
                                        .push(flowRoute((_) => target)),
                                icon: const Icon(LucideIcons.arrowUpRight,
                                    size: 16),
                                label: Text(t('onboarding.open')),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
              Row(children: [
                if (step > 0)
                  OutlinedButton(
                    onPressed: busy ? null : onBack,
                    child: Text(t('onboarding.back')),
                  ),
                const Spacer(),
                FilledButton(
                  onPressed: busy ? null : (isLast ? onFinish : onNext),
                  child: busy
                      ? const FlowLoading(size: 20)
                      : Text(t(isLast
                          ? 'onboarding.finish'
                          : 'onboarding.next')),
                ),
              ]),
            ],
          ),
        ),
      ),
    );
  }
}
