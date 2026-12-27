part of '../automation_text.dart';

String verdictLine(Strings t, PayloadDto detail) {
  final run = (PayloadDto.fromDynamic(detail.value('run')));
  final version = PayloadDto.fromDynamic(detail.value('version'));
  final steps = ((detail.value('steps') as List<dynamic>?) ?? const [])
      .whereType<Map<String, Object?>>()
      .map((e) => e.cast<String, dynamic>())
      .toList();
  PayloadDto? withStatus(String status) {
    for (final s in steps) {
      if ('${s.value('status')}' == status) {
        return PayloadDto.fromDynamic(s);
      }
    }
    return null;
  }

  final dead = withStatus('dead');
  final failed = withStatus('failed');
  final waiting = withStatus('waiting');
  final stopped = dead ?? failed ?? waiting;
  final where = stopped == null
      ? ''
      : '${t('automationRunsStep')} ${stopped.value('seq')} · ${nodeLabel(t, version, '${stopped.value('nodeId')}')}';
  final why = stopped == null ? '' : reasonSentence(t, stopped.value('reasonCode'));

  switch ('${run.value('status')}') {
    case 'cancelled':
      final by = '${detail.value('cancelledByName') ?? ''}'.trim();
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
        '${waiting?['waitUntil'] ?? ''}',
        isAr: t.isAr,
      );
      return '${t('automationRunsVerdictWaiting').replaceAll('{where}', where)} ${t('automationRunsVerdictWaitingUntil').replaceAll('{until}', until)}';
    case 'running':
    case 'queued':
      return t('automationRunsVerdictRunning');
  }
  final reason = reasonSentence(t, run.value('reasonCode'));
  if (reason.isNotEmpty) {
    return reason;
  }
  return '${run.value('error') ?? ''}'.trim().isEmpty
      ? ''
      : t('automationRunsReasonUnknown');
}

/// The trigger kind, the way the web names it, or nothing when the catalogue has no word for it.
String triggerName(Strings t, Object? type) {
  final value = '${type ?? ''}'.trim();
  if (value.isEmpty) {
    return '—';
  }
  final key = 'automation.triggerKind.$value';
  final sentence = t(key);
  return sentence == key ? t('automationRunsReasonUnknown') : sentence;
}
