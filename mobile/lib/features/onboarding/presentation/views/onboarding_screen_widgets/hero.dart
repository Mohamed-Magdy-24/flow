import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/onboarding/presentation/dtos/onboarding_view_dto.dart';
import 'package:flow_mobile/features/onboarding/presentation/views/onboarding_screen_widgets/glass.dart';

/// The large animated document and its orbit, with the step's chips
/// floating around it. Decorative: the title and body carry the meaning,
/// so the hero stays out of the semantics tree.
class OnboardingHero extends StatelessWidget {
  const OnboardingHero({
    super.key,
    required this.size,
    required this.drift,
    required this.chips,
    required this.stepIcon,
    required this.strings,
  });

  final double size;
  final Animation<double> drift;
  final List<OnboardingChip> chips;
  final IconData stepIcon;
  final Strings strings;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: SizedBox(
      key: const ValueKey('onboarding-hero'),
      height: size + Tk.s6,
      child: Stack(
        alignment: Alignment.center,
        clipBehavior: Clip.none,
        children: [
          FlowLoading(size: size),
          OnboardingHeroChip(
            chip: chips[0],
            phase: 0,
            start: 0,
            top: Tk.s2,
            icon: stepIcon,
            heroSize: size,
            drift: drift,
            strings: strings,
          ),
          OnboardingHeroChip(
            chip: chips[1],
            phase: 0.45,
            end: 0,
            top: size * 0.42,
            heroSize: size,
            drift: drift,
            strings: strings,
          ),
          OnboardingHeroChip(
            chip: chips[2],
            phase: 0.8,
            start: Tk.s2,
            bottom: 0,
            heroSize: size,
            drift: drift,
            strings: strings,
          ),
        ],
      ),
    ),
  );
}

/// One floating chip of the hero, bobbing on the shared drift.
class OnboardingHeroChip extends StatelessWidget {
  const OnboardingHeroChip({
    super.key,
    required this.chip,
    required this.phase,
    required this.heroSize,
    required this.drift,
    required this.strings,
    this.start,
    this.end,
    this.top,
    this.bottom,
    this.icon,
  });

  final OnboardingChip chip;
  final double phase;
  final double heroSize;
  final Animation<double> drift;
  final Strings strings;
  final double? start;
  final double? end;
  final double? top;
  final double? bottom;
  final IconData? icon;

  @override
  Widget build(BuildContext context) => PositionedDirectional(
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
        constraints: BoxConstraints(maxWidth: heroSize * 0.52),
        child: OnboardingGlass(
          key: ValueKey('onboarding-chip-${chip.labelKey}'),
          radius: Tk.rPill,
          padding: const EdgeInsets.symmetric(
            horizontal: Tk.s3,
            vertical: Tk.s2,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon ?? chip.icon, size: 15, color: Palette.accentStrong),
              const SizedBox(width: Tk.s2),
              Flexible(
                child: Text(
                  strings(chip.labelKey),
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
