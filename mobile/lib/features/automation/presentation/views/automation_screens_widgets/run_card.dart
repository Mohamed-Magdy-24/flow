part of '../automation_screens.dart';

class _RunCard extends StatelessWidget {
  const _RunCard({required this.t, required this.run, this.workflow});
  final Strings t;
  final PayloadDto run;
  final PayloadDto? workflow;

  @override
  Widget build(BuildContext context) {
    final status = '${run.value('status') ?? ''}';
    final why = reasonSentence(t, run.value('reasonCode'));
    final paper = '${run.value('documentNumber') ?? ''}'.trim();
    final name = workflow == null
        ? t('automationRunsWorkflowGone')
        : automationName(t, workflow!);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            FlowBadge(
              _sentence(t, 'automation.runStatus', status),
              tone: _tone(status),
            ),
            const Spacer(),
            Text(
              _when(t, run.value('startedAt') ?? run.value('createdAt')),
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
          ],
        ),
        const SizedBox(height: Tk.s2),
        Text(name, style: flowText(Tk.tMd, w: FontWeight.w600)),
        const SizedBox(height: Tk.s1),
        Text(
          [
            if (paper.isNotEmpty) Strings.ltr(paper),
            if ('${run.value('versionNo') ?? ''}'.trim().isNotEmpty)
              'v${run.value('versionNo')}',
            '${t('automationRunsColumnsTook')} ${durationLine(t, run)}',
          ].join(' · '),
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
        if (why.isNotEmpty) ...[
          const SizedBox(height: Tk.s2),
          Text(
            why,
            style: flowText(Tk.tXs, color: Palette.danger, height: 1.4),
          ),
        ],
      ],
    );
  }
}
