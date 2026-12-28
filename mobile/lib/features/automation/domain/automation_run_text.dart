import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_step.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_workflow.dart';

/// The words a run is read in. Every line here comes from the shared
/// catalogue, so the phone and the web say the same sentence about the same
/// run, and a code the catalogue does not know is never printed as a code:
/// it becomes the sentence that says the engine did not say why.

/// A workflow's name in the reader's language, falling back to the other
/// one rather than to blank.
String automationName(Strings t, AutomationWorkflow workflow) {
  final ar = workflow.nameAr.trim();
  final en = workflow.nameEn.trim();
  final pick = t.isAr ? (ar.isEmpty ? en : ar) : (en.isEmpty ? ar : en);
  return pick.isEmpty ? t('automationWorkflowsName') : pick;
}

/// A reason code as its sentence, or the sentence that says the engine did
/// not say why.
String reasonSentence(Strings t, Object? code) {
  final value = '${code ?? ''}'.trim();
  if (value.isEmpty) return '';
  final key = 'errors.detail.$value';
  final sentence = t(key);
  return sentence == key ? t('automationRunsReasonUnknown') : sentence;
}

/// A code as the catalogue's sentence. A code the catalogue does not know
/// reads as a dash: the screen never prints a machine's word for a person.
String catalogueSentence(Strings t, String prefix, Object? code) {
  final value = '${code ?? ''}'.trim();
  if (value.isEmpty) return '—';
  final key = '$prefix.$value';
  final sentence = t(key);
  return sentence == key ? '—' : sentence;
}

/// A timestamp in the reader's format.
String automationWhen(Strings t, Object? iso) =>
    formatTimestamp('${iso ?? ''}', isAr: t.isAr);

/// The canvas card's name, so a step reads as what it did rather than as a
/// node id.
String nodeLabel(Strings t, List<AutomationNode> nodes, String nodeId) {
  for (final node in nodes) {
    if (node.id != nodeId) continue;
    final ar = node.labelAr.trim();
    final en = node.labelEn.trim();
    final pick = t.isAr ? (ar.isEmpty ? en : ar) : (en.isEmpty ? ar : en);
    return pick.isEmpty ? node.kind : pick;
  }
  return t('automationRunsNodeGone');
}

/// How long a run took, in the reader's units. A run still going is
/// measured to [now], like the web; [now] is a parameter so the line is
/// testable without the real clock.
String durationLine(Strings t, AutomationRun run, {DateTime? now}) {
  final started = DateTime.tryParse('${run.startedAt ?? ''}');
  if (started == null) return '—';
  final finished = DateTime.tryParse(run.finishedAt) ?? now ?? DateTime.now();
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
