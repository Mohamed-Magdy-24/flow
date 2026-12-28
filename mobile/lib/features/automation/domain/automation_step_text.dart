import 'dart:convert';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_step.dart';

/// What a step did, in a person's words: the whole address it called with
/// the body it sent, or what it waited for, or that it raised a paper. The
/// body is the JSON as it left, not a summary of it.
String didLine(Strings t, AutomationStep step, AutomationAttempt? attempt) {
  if (attempt != null && attempt.hasRequest) {
    final method = attempt.requestMethod.trim();
    final url = attempt.requestUrl.trim();
    if (method.isNotEmpty || url.isNotEmpty) {
      final body = attempt.requestBody;
      return '$method $url${body == null ? '' : ' ${jsonEncode(body)}'}'.trim();
    }
  }
  if (step.nodeKind == 'wait') {
    final until = '${attempt?.requestUntil ?? step.waitUntil}'.trim();
    return until.isEmpty
        ? t('automationRunsDidWaitShort')
        : t('automationRunsDidWait')
              .replaceAll('{until}', formatTimestamp(until, isAr: t.isAr));
  }
  if (step.raisedPaperId.isNotEmpty) {
    return t('automationRunsDidRaisePaper');
  }
  if (step.nodeKind == 'trigger') {
    return t('automationRunsDidStart');
  }
  return t('automationRunsDidNothing');
}

/// What came back: the status and the head of the body, or the failure the
/// call ended on.
String returnedLine(AutomationAttempt? attempt) {
  if (attempt == null) return '—';
  final status = attempt.responseStatus;
  if (status != null) {
    return '$status ${short(attempt.responseBody)}'.trim();
  }
  final error = attempt.error.trim();
  return error.isEmpty ? '—' : short(error);
}

/// The names a body left out, in the body's own Latin spelling: the reader
/// matches them against the JSON above them, so they are never translated.
String leftOutLine(Strings t, AutomationAttempt? attempt) {
  final dropped = (attempt?.droppedFields ?? const <String>[])
      .map((e) => e.trim())
      .where((e) => e.isNotEmpty)
      .toList();
  if (dropped.isEmpty) return '';
  return t('automationRunsLeftOut').replaceAll('{fields}', dropped.join(', '));
}

/// One line of machine text, shortened for a phone. The full value stays in
/// the tooltip on the web; here it is wrapped instead, so nothing is lost.
String short(String text, [int max = 400]) {
  final one = text.replaceAll(RegExp(r'\s+'), ' ').trim();
  return one.length > max ? '${one.substring(0, max)}…' : one;
}

/// The payload as the engine stored it, so the reader sees the JSON rather
/// than a description of it.
String automationJson(Object? value) {
  try {
    return jsonEncode(value);
  } catch (_) {
    return '$value';
  }
}
