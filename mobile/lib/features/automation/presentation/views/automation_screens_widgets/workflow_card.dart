part of '../automation_screens.dart';

class _WorkflowCard extends StatelessWidget {
  const _WorkflowCard({required this.t, required this.workflow});
  final Strings t;
  final PayloadDto workflow;

  @override
  Widget build(BuildContext context) {
    final status = '${workflow.value('status') ?? ''}';
    final version = workflow.value('version');
    final versionNo = version is Map
        ? '${version.value('versionNo') ?? ''}'.trim()
        : '';
    final trigger = workflow.value('trigger');
    final triggerType = trigger is Map ? trigger.value('type') : null;
    final stats = workflow.value('stats');
    final failed = stats is Map
        ? (PayloadDto.fromJson(stats).number('failed24h'))?.toInt() ?? 0
        : 0;
    final dead = stats is Map ? (PayloadDto.fromJson(stats).number('deadSteps'))?.toInt() ?? 0 : 0;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                automationName(t, workflow),
                style: flowText(Tk.tMd, w: FontWeight.w600),
              ),
            ),
            FlowBadge(
              _sentence(t, 'automation.workflows.state', status),
              tone: _tone(status),
            ),
          ],
        ),
        const SizedBox(height: Tk.s2),
        Text(
          '${versionNo.isEmpty ? t('automationWorkflowsNeverPublished') : 'v$versionNo'} · ${triggerName(t, triggerType)}',
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
        if (failed > 0 || dead > 0) ...[
          const SizedBox(height: Tk.s2),
          Wrap(
            spacing: Tk.s2,
            runSpacing: Tk.s2,
            children: [
              if (failed > 0)
                FlowBadge(
                  t('automationWorkflowsFailedCount')
                      .replaceAll('{count}', '$failed'),
                  tone: Tone.danger,
                ),
              if (dead > 0)
                FlowBadge(
                  t('automationWorkflowsOverviewDead')
                      .replaceAll('{count}', '$dead'),
                  tone: Tone.warning,
                ),
            ],
          ),
        ],
      ],
    );
  }
}
