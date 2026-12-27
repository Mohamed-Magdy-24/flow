import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/onboarding/presentation/dtos/onboarding_view_dto.dart';
import 'package:flow_mobile/features/onboarding/presentation/views/onboarding_screen_widgets/glass.dart';

/// The dots pill: one dot per step, the current one stretched.
class TourDots extends StatelessWidget {
  const TourDots({super.key, required this.dto});

  final TourViewDto dto;

  @override
  Widget build(BuildContext context) => Center(
    child: Semantics(
      container: true,
      label: dto.stepOfLabel,
      child: ExcludeSemantics(
        child: OnboardingGlass(
          key: const ValueKey('onboarding-dots'),
          radius: Tk.rPill,
          padding: const EdgeInsets.symmetric(
            horizontal: Tk.s3,
            vertical: Tk.s2,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (var i = 0; i < dto.dots.length; i++) ...[
                if (i > 0) const SizedBox(width: Tk.s2),
                TourDot(active: dto.dots[i]),
              ],
            ],
          ),
        ),
      ),
    ),
  );
}

class TourDot extends StatelessWidget {
  const TourDot({super.key, required this.active});

  final bool active;

  @override
  Widget build(BuildContext context) => AnimatedContainer(
    duration: Tk.dSlow,
    curve: Tk.easeOut,
    width: active ? 26 : 8,
    height: 8,
    decoration: BoxDecoration(
      color: active ? Palette.accent : Palette.muted.withValues(alpha: 0.45),
      borderRadius: BorderRadius.circular(Tk.rPill),
    ),
  );
}

/// The full-width pill Next; on the last step it finishes the tour. Label
/// first, arrow at the reading end: right in English, left in Arabic.
class TourNextButton extends StatelessWidget {
  const TourNextButton({
    super.key,
    required this.strings,
    required this.dto,
    required this.busy,
    required this.onNext,
    required this.onFinish,
  });

  final Strings strings;
  final TourViewDto dto;
  final bool busy;
  final VoidCallback onNext;
  final VoidCallback onFinish;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      borderRadius: BorderRadius.circular(Tk.rPill),
      boxShadow: [
        BoxShadow(
          color: Palette.accent.withValues(alpha: Palette.isDark ? 0.35 : 0.28),
          offset: const Offset(0, 10),
          blurRadius: 24,
          spreadRadius: -8,
        ),
      ],
    ),
    child: FilledButton(
      key: const ValueKey('onboarding-next'),
      onPressed: busy ? null : (dto.isLast ? onFinish : onNext),
      style: FilledButton.styleFrom(
        backgroundColor: Palette.accent,
        foregroundColor: Palette.accentInk,
        disabledBackgroundColor: Palette.accent.withValues(alpha: 0.55),
        disabledForegroundColor: Palette.accentInk,
        minimumSize: const Size.fromHeight(56),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(Tk.rPill),
        ),
        textStyle: flowText(Tk.tLg, w: FontWeight.w700),
        elevation: 0,
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(strings(dto.nextLabelKey)),
          const SizedBox(width: Tk.s2),
          if (busy)
            FlowLoading(
              size: 20,
              ink: Palette.accentInk,
              accent: Palette.accentInk,
            )
          else
            Icon(dto.nextIcon, size: 20),
        ],
      ),
    ),
  );
}

/// Back keeps its place reserved so Next never jumps between the first
/// step and the rest.
class TourBackButton extends StatelessWidget {
  const TourBackButton({
    super.key,
    required this.strings,
    required this.dto,
    required this.busy,
    required this.onBack,
  });

  final Strings strings;
  final TourViewDto dto;
  final bool busy;
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) => SizedBox(
    height: Tk.control,
    child: !dto.showBack
        ? null
        : Center(
            child: TextButton(
              onPressed: busy ? null : onBack,
              style: TextButton.styleFrom(
                foregroundColor: Palette.text,
                minimumSize: const Size(0, Tk.control),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(Tk.rPill),
                ),
                textStyle: flowText(Tk.tSm, w: FontWeight.w600),
              ),
              child: Text(strings('onboarding.back')),
            ),
          ),
  );
}
