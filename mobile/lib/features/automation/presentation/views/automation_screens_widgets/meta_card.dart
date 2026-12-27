part of '../automation_screens.dart';

class _MetaCard extends StatelessWidget {
  const _MetaCard({required this.t, required this.detail});
  final Strings t;
  final PayloadDto detail;

  @override
  Widget build(BuildContext context) {
    final run = (PayloadDto.fromDynamic(detail.value('run')));
    final workflow = PayloadDto.fromDynamic(detail.value('workflow'));
    final version = PayloadDto.fromDynamic(detail.value('version'));
    final paper = PayloadDto.fromDynamic(detail.value('document'));
    final status = '${run.value('status') ?? ''}';
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CardTitle(t('automationRunsDetailTitle')),
          _fact(
            t,
            t('automationRunsColumnsWorkflow'),
            automationName(t, workflow),
          ),
          _fact(
            t,
            t('commonStatus'),
            _sentence(t, 'automation.runStatus', status),
          ),
          _fact(t, t('automationWorkflowsVersion'), 'v${version.value('versionNo')}'),
          _fact(
            t,
            t('automationRunsColumnsPaper'),
            Strings.ltr('${paper.value('number') ?? t('automationRunsDraftPaper')}'),
            ltr: paper.isNotEmpty,
          ),
          _fact(t, t('automationRunsActsAs'), '${detail.value('actorName') ?? '—'}'),
          _fact(
            t,
            t('automationRunsColumnsStarted'),
            _when(t, run.value('startedAt') ?? run.value('createdAt')),
          ),
          _fact(t, t('automationRunsColumnsTook'), durationLine(t, run)),
        ],
      ),
    );
  }
}
