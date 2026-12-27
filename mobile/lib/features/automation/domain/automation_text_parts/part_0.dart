part of '../automation_text.dart';

/// The words a run is read in. Every line here comes from the shared catalogue, so the phone and
/// the web say the same sentence about the same run, and a code the catalogue does not know is
/// never printed as a code: it becomes the sentence that says the engine did not say why.

/// A workflow's name in the reader's language, falling back to the other one rather than to blank.
String automationName(Strings t, PayloadDto workflow) {
  final ar = '${workflow.value('nameAr') ?? ''}'.trim();
  final en = '${workflow.value('nameEn') ?? ''}'.trim();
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
String nodeLabel(Strings t, PayloadDto? version, String nodeId) {
  final definition = version?['definition'];
  final nodes = definition is Map
      ? (definition.value('nodes') as List<dynamic>? ?? const [])
      : const <dynamic>[];
  for (final raw in nodes) {
    if (raw is! Map) continue;
    if ('${raw.value('id')}' != nodeId) continue;
    final ar = '${raw.value('labelAr') ?? ''}'.trim();
    final en = '${raw.value('labelEn') ?? ''}'.trim();
    final pick = t.isAr ? (ar.isEmpty ? en : ar) : (en.isEmpty ? ar : en);
    return pick.isEmpty ? '${raw.value('kind') ?? ''}' : pick;
  }
  return t('automationRunsNodeGone');
}

/// How long a run took, in the reader's units. A run still going is measured to now, like the web.
String durationLine(Strings t, PayloadDto run) {
  final started = DateTime.tryParse('${run.value('startedAt') ?? ''}');
  if (started == null) {
    return '—';
  }
  final finished =
      DateTime.tryParse('${run.value('finishedAt') ?? ''}') ?? DateTime.now();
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
String didLine(Strings t, PayloadDto step, PayloadDto? attempt) {
  final request = attempt?['request'];
  if (request is Map) {
    final method = '${request.value('method') ?? ''}'.trim();
    final url = '${request.value('url') ?? ''}'.trim();
    if (method.isNotEmpty || url.isNotEmpty) {
      final body = request.value('body');
      return '$method $url${body == null ? '' : ' ${jsonEncode(body)}'}'.trim();
    }
  }
  if ('${step.value('nodeKind')}' == 'wait') {
    final request = attempt?['request'];
    final requested = request is Map ? request.value('until') : null;
    final until = '${requested ?? step.value('waitUntil') ?? ''}'.trim();
    return until.isEmpty
        ? t('automationRunsDidWaitShort')
        : t('automationRunsDidWait')
              .replaceAll('{until}', formatTimestamp(until, isAr: t.isAr));
  }
  final output = step.value('output');
  if (output is Map && '${output.value('paperId') ?? ''}'.isNotEmpty) {
    return t('automationRunsDidRaisePaper');
  }
  if ('${step.value('nodeKind')}' == 'trigger') {
    return t('automationRunsDidStart');
  }
  return t('automationRunsDidNothing');
}

/// What came back: the status and the head of the body, or the failure the call ended on.
String returnedLine(PayloadDto? attempt) {
  if (attempt == null) {
    return '—';
  }
  final status = attempt.value('responseStatus');
  if (status != null) {
    return '$status ${short('${attempt.value('responseBody') ?? ''}')}'.trim();
  }
  final error = '${attempt.value('error') ?? ''}'.trim();
  return error.isEmpty ? '—' : short(error);
}

/// The names a body left out, in the body's own Latin spelling: the reader matches them against the
/// JSON above them, so they are never translated.
String leftOutLine(Strings t, PayloadDto? attempt) {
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
PayloadDto? lastAttempt(PayloadDto step) {
  final attempts = ((step.value('attempts') as List<dynamic>?) ?? const [])
      .map(PayloadDto.fromDynamic)
      .toList();
  if (attempts.isEmpty) {
    return null;
  }
  int no(PayloadDto a) => int.tryParse('${a.value('attemptNo') ?? 0}') ?? 0;
  attempts.sort((a, b) => no(b).compareTo(no(a)));
  return attempts.first;
}

/// One line of machine text, shortened for a phone. The full value stays in the tooltip on the web;
/// here it is wrapped instead, so nothing is lost.
String short(String text, [int max = 400]) {
  final one = text.replaceAll(RegExp(r'\s+'), ' ').trim();
  return one.length > max ? '${one.substring(0, max)}…' : one;
}

/// The one line that says what happened and what to do about it, without opening anything.
