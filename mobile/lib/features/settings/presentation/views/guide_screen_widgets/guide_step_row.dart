import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/guide_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/guide_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_screen_widgets/guide_target_opener.dart';

/// One tutorial step: its number (or tick), what it teaches, and the
/// Open / mark-done actions.
class GuideStepRow extends StatelessWidget {
  const GuideStepRow({
    super.key,
    required this.strings,
    required this.me,
    required this.step,
  });

  final Strings strings;
  final MeAccount me;
  final GuideStepDto step;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s3),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: Tk.s6,
            height: Tk.s6,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: step.done
                  ? Palette.successBg
                  : step.isNext
                  ? Palette.accentSoft
                  : Palette.surfaceHover,
              border: Border.all(
                color: step.done
                    ? Palette.success
                    : step.isNext
                    ? Palette.accent
                    : Palette.rule,
              ),
            ),
            child: step.done
                ? Icon(LucideIcons.check, size: 14, color: Palette.success)
                : Text(
                    '${step.number}',
                    style: flowText(
                      Tk.tXs,
                      w: FontWeight.w700,
                      color: step.isNext ? Palette.accent : Palette.muted,
                    ),
                  ),
          ),
          const SizedBox(width: Tk.s3),
          Expanded(
            child: _GuideStepWords(strings: strings, me: me, step: step),
          ),
        ],
      ),
    );
  }
}

class _GuideStepWords extends StatelessWidget {
  const _GuideStepWords({
    required this.strings,
    required this.me,
    required this.step,
  });

  final Strings strings;
  final MeAccount me;
  final GuideStepDto step;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: Tk.s2,
          runSpacing: Tk.s1,
          children: [
            Text(step.title, style: flowText(Tk.tSm, w: FontWeight.w600)),
            if (step.isNext)
              FlowBadge(strings('guide.tutorial.nextStep'), tone: Tone.info),
            if (step.done)
              FlowBadge(strings('guide.tutorial.done'), tone: Tone.success),
          ],
        ),
        const SizedBox(height: Tk.s1),
        Text(
          step.body,
          style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
        ),
        const SizedBox(height: Tk.s2),
        Wrap(
          spacing: Tk.s2,
          runSpacing: Tk.s2,
          children: [
            if (step.target != null)
              OutlinedButton(
                onPressed: () => openGuideTarget(context, step.target, me),
                child: Text(strings('guide.open')),
              ),
            TextButton(
              onPressed: () => context.read<GuideCubit>().toggleStep(
                step.stepId,
                !step.done,
              ),
              child: Text(
                step.done
                    ? strings('guide.tutorial.done')
                    : strings('guide.tutorial.markDone'),
              ),
            ),
          ],
        ),
      ],
    );
  }
}
