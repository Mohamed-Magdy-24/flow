part of '../automation_screens.dart';

class _MetaCard extends StatelessWidget {
  const _MetaCard({required this.t, required this.detail});
  final Strings t;
  final JsonMap detail;

  @override
  Widget build(BuildContext context) {
    final run = (detail['run'] as JsonMap?) ?? const <String, dynamic>{};
    final workflow = detail['workflow'] as JsonMap?;
    final version = detail['version'] as JsonMap?;
    final paper = detail['document'] as JsonMap?;
    final status = '${run['status'] ?? ''}';
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CardTitle(t('automationRunsDetailTitle')),
          _fact(
            t,
            t('automationRunsColumnsWorkflow'),
            workflow == null
                ? t('automationRunsWorkflowGone')
                : automationName(t, workflow),
          ),
          _fact(
            t,
            t('commonStatus'),
            _sentence(t, 'automation.runStatus', status),
          ),
          _fact(
            t,
            t('automationWorkflowsVersion'),
            version == null ? '—' : 'v${version['versionNo']}',
          ),
          _fact(
            t,
            t('automationRunsColumnsPaper'),
            paper == null
                ? '—'
                : Strings.ltr(
                    '${paper['number'] ?? t('automationRunsDraftPaper')}',
                  ),
            ltr: paper != null,
          ),
          _fact(t, t('automationRunsActsAs'), '${detail['actorName'] ?? '—'}'),
          _fact(
            t,
            t('automationRunsColumnsStarted'),
            _when(t, run['startedAt'] ?? run['createdAt']),
          ),
          _fact(t, t('automationRunsColumnsTook'), durationLine(t, run)),
        ],
      ),
    );
  }
}
