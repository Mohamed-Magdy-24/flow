import 'dart:math' as math;
import 'dart:ui' show ImageFilter;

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
      context.read<ProfileRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: BlocBuilder<OnboardingCubit, OnboardingState>(
      builder: (context, state) {
        final t = context.watch<LocaleCubit>().state;
        return switch (state.phase) {
          OnboardingPhase.loading => Scaffold(
            body: Center(child: FlowLoading(size: flowScreenMarkSize(context))),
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

/// The floating chips around the document. Labels are localized through the
/// same string table as every other onboarding sentence; the trio rotates
/// with the step so the hero answers the screen it sits on.
const _chips = <(String, IconData)>[
  ('onboarding.chip.documents', LucideIcons.fileText),
  ('onboarding.chip.approvals', LucideIcons.squareCheck),
  ('onboarding.chip.signatures', LucideIcons.penLine),
  ('onboarding.chip.tracking', LucideIcons.eye),
];

/// Option F — Aurora Glass.
///
/// An aurora wash built only from [Palette] roles (accent, info, success
/// over the canvas) so it follows every appearance and accent the account
/// wears, a frosted glass card holding the large animated Flow document
/// and its orbit ([FlowLoading], the one painter the logo uses) with
/// localized chips floating around it, skip in the end corner, centred
/// title and body, a dots pill, and a full-width pill Next. Directional
/// layout throughout, so Arabic mirrors and English does not; the card
/// centres at a readable measure and scrolls rather than clipping on a
/// short or narrow screen. The cubit, the step list and the mid-tour
/// configure screens are exactly what they were — this is presentation.
class _TourView extends StatefulWidget {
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
  State<_TourView> createState() => _TourViewState();
}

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
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final step = widget.step;
    final current = widget.steps[step];
    final isLast = step == widget.steps.length - 1;
    final target = guideTargetScreen(current.target, widget.me);
    final rtl = Directionality.of(context) == TextDirection.rtl;
    final stepOf = t('onboarding.stepOf')
        .replaceAll('{step}', '${step + 1}')
        .replaceAll('{total}', '${widget.steps.length}');

    return Scaffold(
      body: Stack(
        key: const ValueKey('onboarding-aurora'),
        fit: StackFit.expand,
        children: [
          _Aurora(drift: _drift),
          SafeArea(
            child: LayoutBuilder(
              builder: (context, box) {
                final pad = context.pagePad;
                final contentWidth = math.min(box.maxWidth, 560.0 + pad * 2);
                // The hero grows with the room it has and gives way first
                // on a short screen, never past the mark's own cap of 40%
                // of the shortest side, so the chips hug the document.
                final hero = math
                    .min(
                      math.min(contentWidth * 0.62, box.maxHeight * 0.32),
                      MediaQuery.sizeOf(context).shortestSide * 0.4,
                    )
                    .clamp(112.0, 252.0);
                return Center(
                  child: SizedBox(
                    width: contentWidth,
                    child: Padding(
                      padding: EdgeInsets.fromLTRB(pad, Tk.s3, pad, Tk.s5),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          // No second logo: the one Flow mark is the
                          // animated document in the card below.
                          Row(
                            children: [
                              Flexible(
                                child: _Glass(
                                  radius: Tk.rPill,
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: Tk.s3,
                                    vertical: Tk.s1,
                                  ),
                                  child: Text(
                                    Strings.ltr(stepOf),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: flowText(
                                      Tk.tXs,
                                      w: FontWeight.w600,
                                      color: Palette.muted,
                                    ),
                                  ),
                                ),
                              ),
                              const Spacer(),
                              if (!isLast)
                                Flexible(
                                  child: _Glass(
                                    key: const ValueKey('onboarding-skip'),
                                    radius: Tk.rPill,
                                    child: TextButton(
                                      onPressed: widget.busy
                                          ? null
                                          : widget.onFinish,
                                      style: TextButton.styleFrom(
                                        foregroundColor: Palette.text,
                                        minimumSize: const Size(0, Tk.control),
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: Tk.s4,
                                        ),
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(
                                            Tk.rPill,
                                          ),
                                        ),
                                        textStyle: flowText(
                                          Tk.tSm,
                                          w: FontWeight.w600,
                                        ),
                                      ),
                                      child: Text(
                                        t('onboarding.skip'),
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                    ),
                                  ),
                                ),
                            ],
                          ),
                          Expanded(
                            child: Center(
                              child: SingleChildScrollView(
                                padding: const EdgeInsets.symmetric(
                                  vertical: Tk.s4,
                                ),
                                child: _Glass(
                                  key: const ValueKey('onboarding-glass-card'),
                                  radius: 28,
                                  padding: const EdgeInsets.fromLTRB(
                                    Tk.s6,
                                    Tk.s5,
                                    Tk.s6,
                                    Tk.s6,
                                  ),
                                  child: Column(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      _Hero(
                                        size: hero,
                                        drift: _drift,
                                        step: step,
                                        stepIcon: _stepIcon(current.id),
                                        t: t,
                                      ),
                                      const SizedBox(height: Tk.s4),
                                      PageIn(
                                        key: ValueKey(current.id),
                                        child: Column(
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            Text(
                                              t(current.titleKey),
                                              textAlign: TextAlign.center,
                                              style: flowText(
                                                context.isCompact
                                                    ? Tk.t2xl
                                                    : Tk.tHero,
                                                w: FontWeight.w700,
                                                height: 1.2,
                                              ),
                                            ),
                                            const SizedBox(height: Tk.s3),
                                            ConstrainedBox(
                                              constraints: const BoxConstraints(
                                                maxWidth: 440,
                                              ),
                                              child: Text(
                                                t(current.bodyKey),
                                                textAlign: TextAlign.center,
                                                style: flowText(
                                                  Tk.tMd,
                                                  color: Palette.muted,
                                                  height: 1.65,
                                                ),
                                              ),
                                            ),
                                            if (target != null) ...[
                                              const SizedBox(height: Tk.s5),
                                              OutlinedButton.icon(
                                                onPressed: widget.busy
                                                    ? null
                                                    : () =>
                                                          Navigator.of(context)
                                                              .push(
                                                                flowRoute(
                                                                  (_) => target,
                                                                ),
                                                              ),
                                                style: OutlinedButton.styleFrom(
                                                  foregroundColor:
                                                      Palette.accentStrong,
                                                  backgroundColor:
                                                      Palette.accentSoft,
                                                  side: BorderSide(
                                                    color: Palette.accentLine,
                                                  ),
                                                  minimumSize: const Size(
                                                    0,
                                                    Tk.control,
                                                  ),
                                                  padding:
                                                      const EdgeInsets.symmetric(
                                                        horizontal: Tk.s5,
                                                      ),
                                                  shape: RoundedRectangleBorder(
                                                    borderRadius:
                                                        BorderRadius.circular(
                                                          Tk.rPill,
                                                        ),
                                                  ),
                                                  textStyle: flowText(
                                                    Tk.tSm,
                                                    w: FontWeight.w600,
                                                  ),
                                                ),
                                                icon: const Icon(
                                                  LucideIcons.arrowUpRight,
                                                  size: 16,
                                                ),
                                                label: Text(
                                                  t('onboarding.open'),
                                                ),
                                              ),
                                            ],
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(height: Tk.s4),
                          Center(
                            child: Semantics(
                              container: true,
                              label: stepOf,
                              child: ExcludeSemantics(
                                child: _Glass(
                                  key: const ValueKey('onboarding-dots'),
                                  radius: Tk.rPill,
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: Tk.s3,
                                    vertical: Tk.s2,
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      for (
                                        var i = 0;
                                        i < widget.steps.length;
                                        i++
                                      ) ...[
                                        if (i > 0) const SizedBox(width: Tk.s2),
                                        AnimatedContainer(
                                          duration: Tk.dSlow,
                                          curve: Tk.easeOut,
                                          width: i == step ? 26 : 8,
                                          height: 8,
                                          decoration: BoxDecoration(
                                            color: i == step
                                                ? Palette.accent
                                                : Palette.muted.withValues(
                                                    alpha: 0.45,
                                                  ),
                                            borderRadius: BorderRadius.circular(
                                              Tk.rPill,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(height: Tk.s4),
                          DecoratedBox(
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(Tk.rPill),
                              boxShadow: [
                                BoxShadow(
                                  color: Palette.accent.withValues(
                                    alpha: Palette.isDark ? 0.35 : 0.28,
                                  ),
                                  offset: const Offset(0, 10),
                                  blurRadius: 24,
                                  spreadRadius: -8,
                                ),
                              ],
                            ),
                            child: FilledButton(
                              key: const ValueKey('onboarding-next'),
                              onPressed: widget.busy
                                  ? null
                                  : (isLast ? widget.onFinish : widget.onNext),
                              style: FilledButton.styleFrom(
                                backgroundColor: Palette.accent,
                                foregroundColor: Palette.accentInk,
                                disabledBackgroundColor: Palette.accent
                                    .withValues(alpha: 0.55),
                                disabledForegroundColor: Palette.accentInk,
                                minimumSize: const Size.fromHeight(56),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(Tk.rPill),
                                ),
                                textStyle: flowText(Tk.tLg, w: FontWeight.w700),
                                elevation: 0,
                              ),
                              // Label first, arrow at the reading end:
                              // right in English, left in Arabic.
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Text(
                                    t(
                                      isLast
                                          ? 'onboarding.finish'
                                          : 'onboarding.next',
                                    ),
                                  ),
                                  const SizedBox(width: Tk.s2),
                                  if (widget.busy)
                                    FlowLoading(
                                      size: 20,
                                      ink: Palette.accentInk,
                                      accent: Palette.accentInk,
                                    )
                                  else
                                    Icon(
                                      isLast
                                          ? LucideIcons.check
                                          : rtl
                                          ? LucideIcons.arrowLeft
                                          : LucideIcons.arrowRight,
                                      size: 20,
                                    ),
                                ],
                              ),
                            ),
                          ),
                          // Back keeps its place reserved so Next never jumps
                          // between the first step and the rest.
                          SizedBox(
                            height: Tk.control,
                            child: step == 0
                                ? null
                                : Center(
                                    child: TextButton(
                                      onPressed: widget.busy
                                          ? null
                                          : widget.onBack,
                                      style: TextButton.styleFrom(
                                        foregroundColor: Palette.text,
                                        minimumSize: const Size(0, Tk.control),
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(
                                            Tk.rPill,
                                          ),
                                        ),
                                        textStyle: flowText(
                                          Tk.tSm,
                                          w: FontWeight.w600,
                                        ),
                                      ),
                                      child: Text(t('onboarding.back')),
                                    ),
                                  ),
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

/// The aurora: a role-only gradient wash with three soft colour fields
/// drifting slowly behind the glass. Alpha is stronger on the dark
/// appearance, where the same roles sit on a near-black canvas.
class _Aurora extends StatelessWidget {
  const _Aurora({required this.drift});
  final Animation<double> drift;

  @override
  Widget build(BuildContext context) {
    final dark = Palette.isDark;
    return AnimatedBuilder(
      animation: drift,
      builder: (context, _) {
        final v = Curves.easeInOut.transform(drift.value);
        final sway = (v - 0.5) * 48;
        return Stack(
          fit: StackFit.expand,
          children: [
            DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: AlignmentDirectional.topStart,
                  end: AlignmentDirectional.bottomEnd,
                  colors: [
                    Color.alphaBlend(Palette.accentSoft, Palette.bg),
                    Palette.bg,
                    Color.alphaBlend(Palette.infoBg, Palette.bg),
                  ],
                  stops: const [0, 0.55, 1],
                ),
              ),
            ),
            _blob(
              color: Palette.accent,
              alpha: dark ? 0.30 : 0.24,
              size: 420,
              start: -140 + sway,
              top: -160 - sway / 2,
            ),
            _blob(
              color: Palette.info,
              alpha: dark ? 0.26 : 0.20,
              size: 460,
              end: -180 - sway,
              top: 120 + sway / 2,
            ),
            _blob(
              color: Palette.success,
              alpha: dark ? 0.22 : 0.16,
              size: 400,
              start: -120 - sway / 2,
              bottom: -180 + sway / 2,
            ),
          ],
        );
      },
    );
  }

  Widget _blob({
    required Color color,
    required double alpha,
    required double size,
    double? start,
    double? end,
    double? top,
    double? bottom,
  }) => PositionedDirectional(
    start: start,
    end: end,
    top: top,
    bottom: bottom,
    child: IgnorePointer(
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          gradient: RadialGradient(
            colors: [
              color.withValues(alpha: alpha),
              color.withValues(alpha: 0),
            ],
            stops: const [0, 1],
          ),
        ),
      ),
    ),
  );
}

/// Frosted glass over the aurora: blur, a translucent surface role, a
/// hairline edge and a soft sheen from the top. Used for the card, the
/// chips, the skip corner and the dots pill so they read as one material.
class _Glass extends StatelessWidget {
  const _Glass({
    super.key,
    required this.child,
    required this.radius,
    this.padding = EdgeInsets.zero,
  });
  final Widget child;
  final double radius;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    final shape = BorderRadius.circular(radius);
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: shape,
        boxShadow: Palette.shadowPill,
      ),
      child: ClipRRect(
        borderRadius: shape,
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
          child: DecoratedBox(
            decoration: BoxDecoration(
              borderRadius: shape,
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  Palette.surfaceRaised.withValues(
                    alpha: Palette.isDark ? 0.86 : 0.90,
                  ),
                  Palette.surface.withValues(
                    alpha: Palette.isDark ? 0.90 : 0.94,
                  ),
                ],
              ),
              border: Border.all(
                color: Palette.isDark
                    ? Palette.surfaceRaised.withValues(alpha: 0.55)
                    : Palette.rule.withValues(alpha: 0.7),
              ),
            ),
            child: Padding(padding: padding, child: child),
          ),
        ),
      ),
    );
  }
}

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
  Widget build(BuildContext context) {
    final trio = [
      for (var i = 0; i < 3; i++) _chips[(step + i) % _chips.length],
    ];
    return ExcludeSemantics(
      child: SizedBox(
        key: const ValueKey('onboarding-hero'),
        height: size + Tk.s6,
        child: Stack(
          alignment: Alignment.center,
          clipBehavior: Clip.none,
          children: [
            FlowLoading(size: size),
            _chip(
              context,
              trio[0],
              phase: 0,
              start: 0,
              top: Tk.s2,
              icon: stepIcon,
            ),
            _chip(context, trio[1], phase: 0.45, end: 0, top: size * 0.42),
            _chip(context, trio[2], phase: 0.8, start: Tk.s2, bottom: 0),
          ],
        ),
      ),
    );
  }

  Widget _chip(
    BuildContext context,
    (String, IconData) chip, {
    required double phase,
    double? start,
    double? end,
    double? top,
    double? bottom,
    IconData? icon,
  }) => PositionedDirectional(
    start: start,
    end: end,
    top: top,
    bottom: bottom,
    child: AnimatedBuilder(
      animation: drift,
      builder: (context, child) {
        final bob = math.sin((drift.value + phase) * math.pi) * 5;
        return Transform.translate(offset: Offset(0, -bob), child: child);
      },
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: size * 0.52),
        child: _Glass(
          key: ValueKey('onboarding-chip-${chip.$1}'),
          radius: Tk.rPill,
          padding: const EdgeInsets.symmetric(
            horizontal: Tk.s3,
            vertical: Tk.s2,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon ?? chip.$2, size: 15, color: Palette.accentStrong),
              const SizedBox(width: Tk.s2),
              Flexible(
                child: Text(
                  t(chip.$1),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: flowText(
                    Tk.tXs,
                    w: FontWeight.w700,
                    color: Palette.text,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}
