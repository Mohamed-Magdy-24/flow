part of '../onboarding_screen.dart';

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
  final PayloadDto me;
  final List<OnboardingStep> steps;
  final int step;
  final bool busy;
  final VoidCallback onNext;
  final VoidCallback onBack;
  final VoidCallback onFinish;

  @override
  State<_TourView> createState() => _TourViewState();
}
