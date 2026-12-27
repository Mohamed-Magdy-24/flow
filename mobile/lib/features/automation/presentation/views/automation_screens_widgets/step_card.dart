part of '../automation_screens.dart';

class _StepCard extends StatelessWidget {
  const _StepCard({required this.t, required this.step, this.version});
  final Strings t;
  final PayloadDto step;
  final PayloadDto? version;

  @override
  Widget build(BuildContext context) {
    final status = '${step.value('status') ?? ''}';
    final attempt = lastAttempt(step);
    final did = didLine(t, step, attempt);
    final back = returnedLine(attempt);
    final leftOut = leftOutLine(t, attempt);
    final why = reasonSentence(t, step.value('reasonCode'));
    final isCall = RegExp(r'^(POST|PUT|PATCH|GET|DELETE) ').hasMatch(did);
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  '${step.value('seq')} · ${nodeLabel(t, version, '${step.value('nodeId')}')}',
                  style: flowText(Tk.tSm, w: FontWeight.w600),
                ),
              ),
              FlowBadge(
                _sentence(t, 'automation.stepStatus', status),
                tone: _tone(status),
              ),
            ],
          ),
          const SizedBox(height: Tk.s2),
          Text(
            '${_sentence(t, 'automation.nodeKind', step.value('nodeKind'))} · ${t('automationRunsColumnsAttempt')} ${step.value('attempt')}',
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
          if (why.isNotEmpty) ...[
            const SizedBox(height: Tk.s2),
            Text(
              why,
              style: flowText(Tk.tXs, color: Palette.danger, height: 1.4),
            ),
          ],
          const SizedBox(height: Tk.s3),
          Text(
            t('automationRunsColumnsSent'),
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
          const SizedBox(height: Tk.s1),
          Text(
            did,
            textDirection: isCall ? TextDirection.ltr : null,
            style: isCall
                ? flowMono(Tk.tXs, height: 1.45)
                : flowText(Tk.tXs, height: 1.45),
          ),
          if (leftOut.isNotEmpty) ...[
            const SizedBox(height: Tk.s2),
            Text(
              leftOut,
              textDirection: TextDirection.ltr,
              style: flowMono(Tk.tXs, color: Palette.warning, height: 1.45),
            ),
            const SizedBox(height: Tk.s1),
            Text(
              t('automationRunsLeftOutHint'),
              style: flowText(Tk.tXs, color: Palette.muted, height: 1.4),
            ),
          ],
          const SizedBox(height: Tk.s3),
          Text(
            t('automationRunsColumnsBack'),
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
          const SizedBox(height: Tk.s1),
          Text(
            back,
            textDirection: TextDirection.ltr,
            style: flowMono(Tk.tXs, height: 1.45),
          ),
        ],
      ),
    );
  }
}
