part of '../guide_screen.dart';

extension _GuideViewParts4 on _GuideView {
  Widget _tutorialCard(
    BuildContext context,
    Strings t,
    PayloadDto me,
    GuideState state,
    Map<String, List<TutorialStep>> tutorial,
  ) {
    final steps = [for (final path in tutorial.values) ...path];
    final done = steps
        .where((s) => state.progress.doneSteps.contains(s.stepId))
        .length;
    final remaining = steps.where(
      (s) => !state.progress.doneSteps.contains(s.stepId),
    );
    final nextStep = remaining.isEmpty ? null : remaining.first;
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(LucideIcons.route, size: 18, color: Palette.accent),
              const SizedBox(width: Tk.s2),
              Expanded(
                child: Text(
                  t('guide.tutorial.title'),
                  style: flowText(Tk.tMd, w: FontWeight.w600),
                ),
              ),
              FlowBadge(
                t('guide.tutorial.progress')
                    .replaceAll('{done}', '$done')
                    .replaceAll('{total}', '${steps.length}')
                    .replaceAll('{points}', '${done * TutorialStep.points}'),
                tone: done == steps.length ? Tone.success : Tone.info,
              ),
            ],
          ),
          const SizedBox(height: Tk.s2),
          Text(
            t('guide.tutorial.body'),
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
          const SizedBox(height: Tk.s3),
          ClipRRect(
            borderRadius: BorderRadius.circular(Tk.rPill),
            child: LinearProgressIndicator(
              value: steps.isEmpty ? 1 : done / steps.length,
              minHeight: Tk.s2,
              backgroundColor: Palette.surfaceHover,
              color: Palette.accent,
            ),
          ),
          if (steps.isNotEmpty && done == steps.length) ...[
            const SizedBox(height: Tk.s3),
            Text(
              t('guide.tutorial.completed'),
              style: flowText(Tk.tSm, color: Palette.success, height: 1.5),
            ),
          ],
          for (final path in tutorial.entries) ...[
            const SizedBox(height: Tk.s4),
            Text(
              t('guide.tutorial.forRole')
                  .replaceAll('{name}', t('roles.${path.key}')),
              style: flowText(Tk.tSm, w: FontWeight.w700),
            ),
            for (var i = 0; i < path.value.length; i++)
              _stepRow(
                context,
                t,
                me,
                state,
                path.value[i],
                i + 1,
                isNext: path.value[i].stepId == nextStep?.stepId,
              ),
          ],
        ],
      ),
    );
  }
}
