import 'package:flow_mobile/core/domain/payload_dto.dart';

import 'automation_step.dart';
import 'automation_workflow.dart';

/// The event that woke a run. [payloadJson] is the payload as the
/// engine stored it — the nested event when there is one, else the
/// trigger — so the reader sees the JSON rather than a description.
final class AutomationEvent {
  const AutomationEvent({
    required this.occurredAt,
    required this.type,
    required this.payloadJson,
    required this.hasPayload,
  });

  final Object? occurredAt;
  final Object? type;
  final Object? payloadJson;
  final bool hasPayload;
}

/// One run in full: the run, its workflow, the version it ran, the
/// paper it touched, the event that woke it and every step.
final class AutomationRunDetail {
  const AutomationRunDetail({
    required this.run,
    required this.workflow,
    required this.versionNo,
    required this.nodes,
    required this.paperNumber,
    required this.hasPaper,
    required this.actorName,
    required this.cancelledByName,
    required this.event,
    required this.steps,
  });

  factory AutomationRunDetail.fromPayload(PayloadDto payload) {
    final version = payload.dto('version');
    final paper = payload.dto('document');
    final event = payload.dto('event');
    final raw = event.value('payload');
    final eventPayload = raw is Map ? event.dto('payload') : null;
    final nested = eventPayload?.dto('event');
    return AutomationRunDetail(
      run: AutomationRun.fromPayload(payload.dto('run')),
      workflow: AutomationWorkflow.fromPayload(payload.dto('workflow')),
      versionNo: version.string('versionNo'),
      nodes: [
        for (final node in version.dto('definition').list('nodes'))
          AutomationNode(
            id: node.stringOr('id'),
            kind: node.stringOr('kind'),
            labelAr: node.stringOr('labelAr'),
            labelEn: node.stringOr('labelEn'),
          ),
      ],
      paperNumber: paper.string('number'),
      hasPaper: paper.isNotEmpty,
      actorName: payload.string('actorName'),
      cancelledByName: payload.stringOr('cancelledByName'),
      event: AutomationEvent(
        occurredAt: event.value('occurredAt'),
        type: event.value('type'),
        payloadJson: nested != null && nested.isNotEmpty
            ? nested.toJson()
            : eventPayload?.value('trigger'),
        hasPayload: eventPayload != null,
      ),
      steps: [
        for (final step in payload.list('steps'))
          AutomationStep.fromPayload(step),
      ],
    );
  }

  final AutomationRun run;
  final AutomationWorkflow workflow;
  final String? versionNo;
  final List<AutomationNode> nodes;
  final String? paperNumber;
  final bool hasPaper;
  final String? actorName;
  final String cancelledByName;
  final AutomationEvent event;
  final List<AutomationStep> steps;
}
