import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/automation/domain/automation_run_text.dart';

/// The one line that says what happened and what to do about it, without
/// opening anything.
String verdictLine(Strings t, PayloadDto detail) {
  final run = detail.dto('run');
  final version = detail.dto('version');
  final steps = detail.list('steps');
  PayloadDto? withStatus(String status) {
    for (final s in steps) {
      if (s.stringOr('status') == status) return s;
    }
    return null;
  }

  final dead = withStatus('dead');
  final failed = withStatus('failed');
  final waiting = withStatus('waiting');
  final stopped = dead ?? failed ?? waiting;
  final where = stopped == null
      ? ''
      : '${t('automationRunsStep')} ${stopped.value('seq')} · '
            '${nodeLabel(t, version, stopped.stringOr('nodeId'))}';
  final why = stopped == null
      ? ''
      : reasonSentence(t, stopped.value('reasonCode'));

  switch (run.stringOr('status')) {
    case 'cancelled':
      final by = detail.stringOr('cancelledByName').trim();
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
      final until = formatTimestamp(
        waiting?.stringOr('waitUntil') ?? '',
        isAr: t.isAr,
      );
      return '${t('automationRunsVerdictWaiting').replaceAll('{where}', where)} '
          '${t('automationRunsVerdictWaitingUntil').replaceAll('{until}', until)}';
    case 'running':
    case 'queued':
      return t('automationRunsVerdictRunning');
  }
  final reason = reasonSentence(t, run.value('reasonCode'));
  if (reason.isNotEmpty) return reason;
  return run.stringOr('error').trim().isEmpty
      ? ''
      : t('automationRunsReasonUnknown');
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
