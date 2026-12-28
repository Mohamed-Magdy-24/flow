import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/onboarding/presentation/dtos/onboarding_view_dto.dart';
import 'package:flow_mobile/features/onboarding/presentation/views/onboarding_screen_widgets/glass.dart';
import 'package:flow_mobile/features/onboarding/presentation/views/onboarding_screen_widgets/hero.dart';

/// The frosted card holding the hero, the step's title and body, and the
/// button that opens the configure screen the step is about.
class TourGlassCard extends StatelessWidget {
  const TourGlassCard({
    super.key,
    required this.strings,
    required this.dto,
    required this.heroSize,
    required this.drift,
    required this.busy,
    required this.target,
  });

  final Strings strings;
  final TourViewDto dto;
  final double heroSize;
  final Animation<double> drift;
  final bool busy;
  final Widget? target;

  @override
  Widget build(BuildContext context) => Expanded(
    child: Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.symmetric(vertical: Tk.s4),
        child: OnboardingGlass(
          key: const ValueKey('onboarding-glass-card'),
          radius: 28,
          padding: const EdgeInsets.fromLTRB(Tk.s6, Tk.s5, Tk.s6, Tk.s6),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              OnboardingHero(
                size: heroSize,
                drift: drift,
                chips: dto.chips,
                stepIcon: dto.current.icon,
                strings: strings,
              ),
              const SizedBox(height: Tk.s4),
              TourStepText(
                strings: strings,
                dto: dto,
                busy: busy,
                target: target,
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

/// The step's title and body, swapped with the page-in motion per step.
class TourStepText extends StatelessWidget {
  const TourStepText({
    super.key,
    required this.strings,
    required this.dto,
    required this.busy,
    required this.target,
  });

  final Strings strings;
  final TourViewDto dto;
  final bool busy;
  final Widget? target;

  @override
  Widget build(BuildContext context) => PageIn(
    key: ValueKey(dto.current.id),
    child: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          strings(dto.current.titleKey),
          textAlign: TextAlign.center,
          style: flowText(
            FlowResponsive.of(context).isCompact ? Tk.t2xl : Tk.tHero,
            w: FontWeight.w700,
            height: 1.2,
          ),
        ),
        const SizedBox(height: Tk.s3),
        ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 440),
          child: Text(
            strings(dto.current.bodyKey),
            textAlign: TextAlign.center,
            style: flowText(Tk.tMd, color: Palette.muted, height: 1.65),
          ),
        ),
        if (target != null) ...[
          const SizedBox(height: Tk.s5),
          TourOpenTargetButton(strings: strings, busy: busy, target: target!),
        ],
      ],
    ),
  );
}

/// Opens the configure screen behind the current step, mid-tour.
class TourOpenTargetButton extends StatelessWidget {
  const TourOpenTargetButton({
    super.key,
    required this.strings,
    required this.busy,
    required this.target,
  });

  final Strings strings;
  final bool busy;
  final Widget target;

  @override
  Widget build(BuildContext context) => OutlinedButton.icon(
    onPressed: busy
        ? null
        : () => context.pushNamed(FlowRoute.guideTarget.name, extra: target),
    style: OutlinedButton.styleFrom(
      foregroundColor: Palette.accentStrong,
      backgroundColor: Palette.accentSoft,
      side: BorderSide(color: Palette.accentLine),
      minimumSize: const Size(0, Tk.control),
      padding: const EdgeInsets.symmetric(horizontal: Tk.s5),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(Tk.rPill),
      ),
      textStyle: flowText(Tk.tSm, w: FontWeight.w600),
    ),
    icon: const Icon(LucideIcons.arrowUpRight, size: 16),
    label: Text(strings('onboarding.open')),
  );
}
