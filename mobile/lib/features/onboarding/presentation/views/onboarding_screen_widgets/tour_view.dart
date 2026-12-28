import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/onboarding/domain/onboarding_steps.dart';
import 'package:flow_mobile/features/onboarding/presentation/dtos/onboarding_view_dto.dart';
import 'package:flow_mobile/features/onboarding/presentation/views/onboarding_screen_widgets/aurora.dart';
import 'package:flow_mobile/features/onboarding/presentation/views/onboarding_screen_widgets/tour_actions.dart';
import 'package:flow_mobile/features/onboarding/presentation/views/onboarding_screen_widgets/tour_card.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_targets.dart';
import 'package:flow_mobile/features/onboarding/presentation/views/onboarding_screen_widgets/tour_progress.dart';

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
class TourView extends StatefulWidget {
  const TourView({
    super.key,
    required this.me,
    required this.steps,
    required this.step,
    required this.busy,
    required this.onNext,
    required this.onBack,
    required this.onFinish,
  });
  final MeAccount me;
  final List<OnboardingStep> steps;
  final int step;
  final bool busy;
  final VoidCallback onNext;
  final VoidCallback onBack;
  final VoidCallback onFinish;

  @override
  State<TourView> createState() => _TourViewState();
}

class _TourViewState extends State<TourView>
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
    final dto = TourViewDto.fromSteps(
      widget.steps,
      step: widget.step,
      strings: t,
      rtl: Directionality.of(context) == TextDirection.rtl,
    );
    return Scaffold(
      body: Stack(
        key: const ValueKey('onboarding-aurora'),
        fit: StackFit.expand,
        children: [
          OnboardingAurora(drift: _drift),
          SafeArea(
            child: TourContent(
              strings: t,
              dto: dto,
              drift: _drift,
              busy: widget.busy,
              target: guideTargetScreen(dto.current.target, widget.me),
              onNext: widget.onNext,
              onBack: widget.onBack,
              onFinish: widget.onFinish,
            ),
          ),
        ],
      ),
    );
  }
}

/// The tour column inside the aurora: top row, glass card, dots, actions.
class TourContent extends StatelessWidget {
  const TourContent({
    super.key,
    required this.strings,
    required this.dto,
    required this.drift,
    required this.busy,
    required this.target,
    required this.onNext,
    required this.onBack,
    required this.onFinish,
  });

  final Strings strings;
  final TourViewDto dto;
  final Animation<double> drift;
  final bool busy;
  final Widget? target;
  final VoidCallback onNext;
  final VoidCallback onBack;
  final VoidCallback onFinish;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final layout = TourLayoutDto.fromMetrics(
        maxWidth: box.maxWidth,
        maxHeight: box.maxHeight,
        shortestSide: MediaQuery.sizeOf(context).shortestSide,
        pagePad: FlowResponsive.of(context).pagePad,
      );
      return Center(
        child: SizedBox(
          width: layout.contentWidth,
          child: Padding(
            padding: EdgeInsets.fromLTRB(layout.pad, Tk.s3, layout.pad, Tk.s5),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // No second logo: the one Flow mark is the animated
                // document in the card below.
                TourTopRow(
                  strings: strings,
                  dto: dto,
                  busy: busy,
                  onFinish: onFinish,
                ),
                TourGlassCard(
                  strings: strings,
                  dto: dto,
                  heroSize: layout.heroSize,
                  drift: drift,
                  busy: busy,
                  target: target,
                ),
                const SizedBox(height: Tk.s4),
                TourDots(dto: dto),
                const SizedBox(height: Tk.s4),
                TourNextButton(
                  strings: strings,
                  dto: dto,
                  busy: busy,
                  onNext: onNext,
                  onFinish: onFinish,
                ),
                TourBackButton(
                  strings: strings,
                  dto: dto,
                  busy: busy,
                  onBack: onBack,
                ),
              ],
            ),
          ),
        ),
      );
    },
  );
}
