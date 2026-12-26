part of '../guide_screen.dart';

extension _GuideViewParts5 on _GuideView {
  Widget _stepRow(
    BuildContext context,
    Strings t,
    PayloadDto me,
    GuideState state,
    TutorialStep step,
    int number, {
    required bool isNext,
  }) {
    final done = state.progress.doneSteps.contains(step.stepId);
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
              color: done
                  ? Palette.successBg
                  : isNext
                  ? Palette.accentSoft
                  : Palette.surfaceHover,
              border: Border.all(
                color: done
                    ? Palette.success
                    : isNext
                    ? Palette.accent
                    : Palette.rule,
              ),
            ),
            child: done
                ? Icon(LucideIcons.check, size: 14, color: Palette.success)
                : Text(
                    '$number',
                    style: flowText(
                      Tk.tXs,
                      w: FontWeight.w700,
                      color: isNext ? Palette.accent : Palette.muted,
                    ),
                  ),
          ),
          const SizedBox(width: Tk.s3),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: Tk.s2,
                  runSpacing: Tk.s1,
                  children: [
                    Text(
                      t(step.entry.titleKey),
                      style: flowText(Tk.tSm, w: FontWeight.w600),
                    ),
                    if (isNext)
                      FlowBadge(t('guide.tutorial.nextStep'), tone: Tone.info),
                    if (done)
                      FlowBadge(t('guide.tutorial.done'), tone: Tone.success),
                  ],
                ),
                const SizedBox(height: Tk.s1),
                Text(
                  t(step.entry.bodyKey),
                  style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
                ),
                const SizedBox(height: Tk.s2),
                Wrap(
                  spacing: Tk.s2,
                  runSpacing: Tk.s2,
                  children: [
                    if (step.entry.target != null)
                      OutlinedButton(
                        onPressed: () => _open(context, step.entry.target, me),
                        child: Text(t('guide.open')),
                      ),
                    TextButton(
                      onPressed: () => context.read<GuideCubit>().toggleStep(
                        step.stepId,
                        !done,
                      ),
                      child: Text(
                        done
                            ? t('guide.tutorial.done')
                            : t('guide.tutorial.markDone'),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
