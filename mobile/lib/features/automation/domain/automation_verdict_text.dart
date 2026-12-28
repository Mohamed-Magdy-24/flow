import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_run_detail.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_step.dart';
import 'package:flow_mobile/features/automation/domain/automation_run_text.dart';

/// The one line that says what happened and what to do about it, without
/// opening anything.
String verdictLine(Strings t, AutomationRunDetail detail) {
  final run = detail.run;
  final steps = detail.steps;
  AutomationStep? withStatus(String status) {
    for (final s in steps) {
      if (s.status == status) return s;
    }
    return null;
  }

  final dead = withStatus('dead');
  final failed = withStatus('failed');
  final waiting = withStatus('waiting');
  final stopped = dead ?? failed ?? waiting;
  final where = stopped == null
      ? ''
      : '${t('automationRunsStep')} ${stopped.seq} · '
            '${nodeLabel(t, detail.nodes, stopped.nodeId)}';
  final why = stopped == null ? '' : reasonSentence(t, stopped.reasonCode);

  switch (run.status) {
    case 'cancelled':
      final by = detail.cancelledByName.trim();
      return by.isEmpty
          ? t('automationRunsVerdictCancelled')
          : t('automationRunsVerdictCancelledBy').replaceAll('{name}', by);
    case 'succeeded':
      return t('automationRunsVerdictSucceeded');
    case 'failed':
      return [
        t('automationRunsVerdictFailed').replaceAll('{where}', where),
        if (why.isNotEmpty) why,
        if (dead != null) t('automationRunsVerdictReplay'),
      ].where((part) => part.isNotEmpty).join(' — ');
    case 'waiting':
      final until = formatTimestamp(waiting?.waitUntil ?? '', isAr: t.isAr);
      return '${t('automationRunsVerdictWaiting').replaceAll('{where}', where)} '
          '${t('automationRunsVerdictWaitingUntil').replaceAll('{until}', until)}';
    case 'running':
    case 'queued':
      return t('automationRunsVerdictRunning');
  }
  final reason = reasonSentence(t, run.reasonCode);
  if (reason.isNotEmpty) return reason;
  return run.error.trim().isEmpty ? '' : t('automationRunsReasonUnknown');
}

/// The trigger kind, the way the web names it, or nothing when the
/// catalogue has no word for it.
String triggerName(Strings t, Object? type) {
  final value = '${type ?? ''}'.trim();
  if (value.isEmpty) return '—';
  final key = 'automation.triggerKind.$value';
  final sentence = t(key);
  return sentence == key ? t('automationRunsReasonUnknown') : sentence;
}
