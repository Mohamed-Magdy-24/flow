import 'dart:math' as math;

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/onboarding/domain/onboarding_steps.dart';

/// The tour steps the hero can picture; anything else is [welcome]'s sparkle.
enum OnboardingStepKind {
  welcome(LucideIcons.sparkles),
  documents(LucideIcons.fileText),
  approvals(LucideIcons.squareCheck),
  account(LucideIcons.userCog),
  notifications(LucideIcons.bellRing),
  locations(LucideIcons.mapPin),
  people(LucideIcons.users),
  types(LucideIcons.fileCog),
  integrations(LucideIcons.plug),
  guide(LucideIcons.bookOpen);

  const OnboardingStepKind(this.icon);
  final IconData icon;

  static OnboardingStepKind parse(String id) => values.firstWhere(
    (kind) => kind.name == id,
    orElse: () => OnboardingStepKind.welcome,
  );
}

/// The floating chips around the document. Labels are localized through the
/// same string table as every other onboarding sentence; the trio rotates
/// with the step so the hero answers the screen it sits on.
enum OnboardingChip {
  documents('onboarding.chip.documents', LucideIcons.fileText),
  approvals('onboarding.chip.approvals', LucideIcons.squareCheck),
  signatures('onboarding.chip.signatures', LucideIcons.penLine),
  tracking('onboarding.chip.tracking', LucideIcons.eye);

  const OnboardingChip(this.labelKey, this.icon);
  final String labelKey;
  final IconData icon;

  static List<OnboardingChip> trioFor(int step) => [
    for (var i = 0; i < 3; i++) values[(step + i) % values.length],
  ];
}

/// One tour step, display-ready.
class OnboardingStepDto {
  const OnboardingStepDto({
    required this.id,
    required this.titleKey,
    required this.bodyKey,
    required this.target,
    required this.icon,
  });

  factory OnboardingStepDto.fromStep(OnboardingStep step) => OnboardingStepDto(
    id: step.id,
    titleKey: step.titleKey,
    bodyKey: step.bodyKey,
    target: step.target,
    icon: OnboardingStepKind.parse(step.id).icon,
  );

  final String id;
  final String titleKey;
  final String bodyKey;
  final String? target;
  final IconData icon;
}

/// The whole tour at one step: current card, progress label, dots and the
/// Next button's words and arrow, resolved before any widget draws.
class TourViewDto {
  const TourViewDto({
    required this.current,
    required this.step,
    required this.total,
    required this.isLast,
    required this.stepOfLabel,
    required this.nextLabelKey,
    required this.nextIcon,
    required this.chips,
  });

  factory TourViewDto.fromSteps(
    List<OnboardingStep> steps, {
    required int step,
    required Strings strings,
    required bool rtl,
  }) {
    final isLast = step == steps.length - 1;
    return TourViewDto(
      current: OnboardingStepDto.fromStep(steps[step]),
      step: step,
      total: steps.length,
      isLast: isLast,
      stepOfLabel: strings('onboarding.stepOf')
          .replaceAll('{step}', '${step + 1}')
          .replaceAll('{total}', '${steps.length}'),
      nextLabelKey: isLast ? 'onboarding.finish' : 'onboarding.next',
      nextIcon: isLast
          ? LucideIcons.check
          : rtl
          ? LucideIcons.arrowLeft
          : LucideIcons.arrowRight,
      chips: OnboardingChip.trioFor(step),
    );
  }

  final OnboardingStepDto current;
  final int step;
  final int total;
  final bool isLast;
  final String stepOfLabel;
  final String nextLabelKey;
  final IconData nextIcon;
  final List<OnboardingChip> chips;

  bool get showSkip => !isLast;
  bool get showBack => step > 0;
  List<bool> get dots => [for (var i = 0; i < total; i++) i == step];
}

/// The card centres at a readable measure; the hero grows with the room it
/// has and gives way first on a short screen, never past the mark's own cap
/// of 40% of the shortest side, so the chips hug the document.
class TourLayoutDto {
  const TourLayoutDto({
    required this.pad,
    required this.contentWidth,
    required this.heroSize,
  });

  factory TourLayoutDto.fromMetrics({
    required double maxWidth,
    required double maxHeight,
    required double shortestSide,
    required double pagePad,
  }) {
    final contentWidth = math.min(maxWidth, 560.0 + pagePad * 2);
    return TourLayoutDto(
      pad: pagePad,
      contentWidth: contentWidth,
      heroSize: math
          .min(
            math.min(contentWidth * 0.62, maxHeight * 0.32),
            shortestSide * 0.4,
          )
          .clamp(112.0, 252.0),
    );
  }

  final double pad;
  final double contentWidth;
  final double heroSize;
}
