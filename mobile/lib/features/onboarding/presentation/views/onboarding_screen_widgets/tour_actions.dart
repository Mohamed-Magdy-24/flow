import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/onboarding/presentation/dtos/onboarding_view_dto.dart';
import 'package:flow_mobile/features/onboarding/presentation/views/onboarding_screen_widgets/glass.dart';

/// Step counter in one corner, skip in the other.
class TourTopRow extends StatelessWidget {
  const TourTopRow({
    super.key,
    required this.strings,
    required this.dto,
    required this.busy,
    required this.onFinish,
  });

  final Strings strings;
  final TourViewDto dto;
  final bool busy;
  final VoidCallback onFinish;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Flexible(
        child: OnboardingGlass(
          radius: Tk.rPill,
          padding: const EdgeInsets.symmetric(
            horizontal: Tk.s3,
            vertical: Tk.s1,
          ),
          child: Text(
            Strings.ltr(dto.stepOfLabel),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: flowText(Tk.tXs, w: FontWeight.w600, color: Palette.muted),
          ),
        ),
      ),
      const Spacer(),
      if (dto.showSkip)
        Flexible(
          child: TourSkipButton(
            strings: strings,
            busy: busy,
            onFinish: onFinish,
          ),
        ),
    ],
  );
}

/// Skip: the same stamp as finishing, from the end corner.
class TourSkipButton extends StatelessWidget {
  const TourSkipButton({
    super.key,
    required this.strings,
    required this.busy,
    required this.onFinish,
  });

  final Strings strings;
  final bool busy;
  final VoidCallback onFinish;

  @override
  Widget build(BuildContext context) => OnboardingGlass(
    key: const ValueKey('onboarding-skip'),
    radius: Tk.rPill,
    child: TextButton(
      onPressed: busy ? null : onFinish,
      style: TextButton.styleFrom(
        foregroundColor: Palette.text,
        minimumSize: const Size(0, Tk.control),
        padding: const EdgeInsets.symmetric(horizontal: Tk.s4),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(Tk.rPill),
        ),
        textStyle: flowText(Tk.tSm, w: FontWeight.w600),
      ),
      child: Text(
        strings('onboarding.skip'),
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
      ),
    ),
  );
}
