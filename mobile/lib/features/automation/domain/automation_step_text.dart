import 'dart:convert';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/utils/json.dart';

/// What a step did, in a person's words: the whole address it called with
/// the body it sent, or what it waited for, or that it raised a paper. The
/// body is the JSON as it left, not a summary of it.
String didLine(Strings t, PayloadDto step, PayloadDto? attempt) {
  final request = attempt?.dto('request');
  if (request != null && request.isNotEmpty) {
    final method = request.stringOr('method').trim();
    final url = request.stringOr('url').trim();
    if (method.isNotEmpty || url.isNotEmpty) {
      final body = request.value('body');
      return '$method $url${body == null ? '' : ' ${jsonEncode(body)}'}'.trim();
    }
  }
  if (step.stringOr('nodeKind') == 'wait') {
    final requested = attempt?.dto('request').value('until');
    final until = '${requested ?? step.value('waitUntil') ?? ''}'.trim();
    return until.isEmpty
        ? t('automationRunsDidWaitShort')
        : t('automationRunsDidWait')
              .replaceAll('{until}', formatTimestamp(until, isAr: t.isAr));
  }
  final output = step.dto('output');
  if (output.stringOr('paperId').isNotEmpty) {
    return t('automationRunsDidRaisePaper');
  }
  if (step.stringOr('nodeKind') == 'trigger') {
    return t('automationRunsDidStart');
  }
  return t('automationRunsDidNothing');
}

/// What came back: the status and the head of the body, or the failure the
/// call ended on.
String returnedLine(PayloadDto? attempt) {
  if (attempt == null) return '—';
  final status = attempt.value('responseStatus');
  if (status != null) {
    return '$status ${short(attempt.stringOr('responseBody'))}'.trim();
  }
  final error = attempt.stringOr('error').trim();
  return error.isEmpty ? '—' : short(error);
}

/// The names a body left out, in the body's own Latin spelling: the reader
/// matches them against the JSON above them, so they are never translated.
String leftOutLine(Strings t, PayloadDto? attempt) {
  final dropped = (attempt?.strings('droppedFields') ?? const <String>[])
      .map((e) => e.trim())
      .where((e) => e.isNotEmpty)
      .toList();
  if (dropped.isEmpty) return '';
  return t('automationRunsLeftOut').replaceAll('{fields}', dropped.join(', '));
}

/// The newest attempt that actually ran, which is the one that says what
/// the step last did.
PayloadDto? lastAttempt(PayloadDto step) {
  final attempts = step.list('attempts');
  if (attempts.isEmpty) return null;
  final sorted = [...attempts]
    ..sort(
      (a, b) =>
          (b.integer('attemptNo') ?? 0).compareTo(a.integer('attemptNo') ?? 0),
    );
  return sorted.first;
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
