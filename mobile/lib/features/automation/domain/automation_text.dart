import 'dart:convert';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/utils/json.dart';

/// The words a run is read in. Every line here comes from the shared catalogue, so the phone and
/// the web say the same sentence about the same run, and a code the catalogue does not know is
/// never printed as a code: it becomes the sentence that says the engine did not say why.

/// A workflow's name in the reader's language, falling back to the other one rather than to blank.
String automationName(Strings t, JsonMap workflow) {
  final ar = '${workflow['nameAr'] ?? ''}'.trim();
  final en = '${workflow['nameEn'] ?? ''}'.trim();
  final pick = t.isAr ? (ar.isEmpty ? en : ar) : (en.isEmpty ? ar : en);
  return pick.isEmpty ? t('automationWorkflowsName') : pick;
}

/// A reason code as its sentence, or the sentence that says the engine did not say why.
String reasonSentence(Strings t, Object? code) {
  final value = '${code ?? ''}'.trim();
  if (value.isEmpty) {
    return '';
  }
  final key = 'errors.detail.$value';
  final sentence = t(key);
  return sentence == key ? t('automationRunsReasonUnknown') : sentence;
}

/// The canvas card's name, so a step reads as what it did rather than as a node id.
String nodeLabel(Strings t, JsonMap? version, String nodeId) {
  final definition = version?['definition'];
  final nodes = definition is Map
      ? (definition['nodes'] as List<dynamic>? ?? const [])
      : const <dynamic>[];
  for (final raw in nodes) {
    if (raw is! Map) continue;
    if ('${raw['id']}' != nodeId) continue;
    final ar = '${raw['labelAr'] ?? ''}'.trim();
    final en = '${raw['labelEn'] ?? ''}'.trim();
    final pick = t.isAr ? (ar.isEmpty ? en : ar) : (en.isEmpty ? ar : en);
    return pick.isEmpty ? '${raw['kind'] ?? ''}' : pick;
  }
  return t('automationRunsNodeGone');
}

/// How long a run took, in the reader's units. A run still going is measured to now, like the web.
String durationLine(Strings t, JsonMap run) {
  final started = DateTime.tryParse('${run['startedAt'] ?? ''}');
  if (started == null) {
    return '—';
  }
  final finished =
      DateTime.tryParse('${run['finishedAt'] ?? ''}') ?? DateTime.now();
  final ms = finished.difference(started).inMilliseconds;
  String withValue(String key, int value) =>
      t(key).replaceAll('{value}', '$value');
  if (ms < 1000) {
    return withValue('automationRunsDurationMs', ms < 0 ? 0 : ms);
  }
  if (ms < 60000) {
    return withValue('automationRunsDurationSeconds', (ms / 1000).round());
  }
  return withValue('automationRunsDurationMinutes', (ms / 60000).round());
}

/// What a step did, in a person's words: the whole address it called with the body it sent, or what
/// it waited for, or that it raised a paper. The body is the JSON as it left, not a summary of it.
String didLine(Strings t, JsonMap step, JsonMap? attempt) {
  final request = attempt?['request'];
  if (request is Map) {
    final method = '${request['method'] ?? ''}'.trim();
    final url = '${request['url'] ?? ''}'.trim();
    if (method.isNotEmpty || url.isNotEmpty) {
      final body = request['body'];
      return '$method $url${body == null ? '' : ' ${jsonEncode(body)}'}'.trim();
    }
  }
  if ('${step['nodeKind']}' == 'wait') {
    final request = attempt?['request'];
    final requested = request is Map ? request['until'] : null;
    final until = '${requested ?? step['waitUntil'] ?? ''}'.trim();
    return until.isEmpty
        ? t('automationRunsDidWaitShort')
        : t('automationRunsDidWait')
              .replaceAll('{until}', formatTimestamp(until, isAr: t.isAr));
  }
  final output = step['output'];
  if (output is Map && '${output['paperId'] ?? ''}'.isNotEmpty) {
    return t('automationRunsDidRaisePaper');
  }
  if ('${step['nodeKind']}' == 'trigger') {
    return t('automationRunsDidStart');
  }
  return t('automationRunsDidNothing');
}

/// What came back: the status and the head of the body, or the failure the call ended on.
String returnedLine(JsonMap? attempt) {
  if (attempt == null) {
    return '—';
  }
  final status = attempt['responseStatus'];
  if (status != null) {
    return '$status ${short('${attempt['responseBody'] ?? ''}')}'.trim();
  }
  final error = '${attempt['error'] ?? ''}'.trim();
  return error.isEmpty ? '—' : short(error);
}

/// The names a body left out, in the body's own Latin spelling: the reader matches them against the
/// JSON above them, so they are never translated.
String leftOutLine(Strings t, JsonMap? attempt) {
  final dropped = ((attempt?['droppedFields'] as List<dynamic>?) ?? const [])
      .map((e) => '$e'.trim())
      .where((e) => e.isNotEmpty)
      .toList();
  if (dropped.isEmpty) {
    return '';
  }
  return t('automationRunsLeftOut').replaceAll('{fields}', dropped.join(', '));
}

/// The newest attempt that actually ran, which is the one that says what the step last did.
JsonMap? lastAttempt(JsonMap step) {
  final attempts = ((step['attempts'] as List<dynamic>?) ?? const [])
      .whereType<Map>()
      .toList();
  if (attempts.isEmpty) {
    return null;
  }
  int no(Map a) => int.tryParse('${a['attemptNo'] ?? 0}') ?? 0;
  attempts.sort((a, b) => no(b).compareTo(no(a)));
  return attempts.first.cast<String, dynamic>();
}

/// One line of machine text, shortened for a phone. The full value stays in the tooltip on the web;
/// here it is wrapped instead, so nothing is lost.
String short(String text, [int max = 400]) {
  final one = text.replaceAll(RegExp(r'\s+'), ' ').trim();
  return one.length > max ? '${one.substring(0, max)}…' : one;
}

/// The one line that says what happened and what to do about it, without opening anything.
String verdictLine(Strings t, JsonMap detail) {
  final run = (detail['run'] as JsonMap?) ?? const <String, dynamic>{};
  final version = detail['version'] as JsonMap?;
  final steps = ((detail['steps'] as List<dynamic>?) ?? const [])
      .whereType<Map>()
      .map((e) => e.cast<String, dynamic>())
      .toList();
  JsonMap? withStatus(String status) {
    for (final s in steps) {
      if ('${s['status']}' == status) {
        return s;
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
      : '${t('automationRunsStep')} ${stopped['seq']} · ${nodeLabel(t, version, '${stopped['nodeId']}')}';
  final why = stopped == null ? '' : reasonSentence(t, stopped['reasonCode']);

  switch ('${run['status']}') {
    case 'cancelled':
      final by = '${detail['cancelledByName'] ?? ''}'.trim();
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
  final reason = reasonSentence(t, run['reasonCode']);
  if (reason.isNotEmpty) {
    return reason;
  }
  return '${run['error'] ?? ''}'.trim().isEmpty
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
