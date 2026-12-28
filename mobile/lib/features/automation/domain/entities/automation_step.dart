import 'package:flow_mobile/core/domain/payload_dto.dart';

/// One canvas node of the version a run ran, so a step reads as what it
/// did rather than as a node id.
final class AutomationNode {
  const AutomationNode({
    required this.id,
    required this.kind,
    required this.labelAr,
    required this.labelEn,
  });

  final String id;
  final String kind;
  final String labelAr;
  final String labelEn;
}

/// What one attempt of a step sent and got back. The request stays
/// whole: the address and the body as they left are the record.
final class AutomationAttempt {
  const AutomationAttempt({
    required this.attemptNo,
    required this.requestMethod,
    required this.requestUrl,
    required this.requestBody,
    required this.requestUntil,
    required this.hasRequest,
    required this.responseStatus,
    required this.responseBody,
    required this.error,
    required this.droppedFields,
  });

  factory AutomationAttempt.fromPayload(PayloadDto payload) {
    final request = payload.dto('request');
    return AutomationAttempt(
      attemptNo: payload.integer('attemptNo') ?? 0,
      requestMethod: request.stringOr('method'),
      requestUrl: request.stringOr('url'),
      requestBody: request.value('body'),
      requestUntil: request.value('until'),
      hasRequest: request.isNotEmpty,
      responseStatus: payload.value('responseStatus'),
      responseBody: payload.stringOr('responseBody'),
      error: payload.stringOr('error'),
      droppedFields: payload.strings('droppedFields'),
    );
  }

  final int attemptNo;
  final String requestMethod;
  final String requestUrl;
  final Object? requestBody;
  final Object? requestUntil;
  final bool hasRequest;
  final Object? responseStatus;
  final String responseBody;
  final String error;

  /// The names a body rule left out, in the body's own spelling.
  final List<String> droppedFields;
}

/// One step of a run, with every attempt it made.
final class AutomationStep {
  const AutomationStep({
    this.id = '',
    required this.seq,
    required this.nodeId,
    required this.nodeKind,
    required this.status,
    required this.attempt,
    required this.reasonCode,
    required this.waitUntil,
    required this.raisedPaperId,
    required this.attempts,
  });

  factory AutomationStep.fromPayload(PayloadDto payload) => AutomationStep(
    id: payload.stringOr('id'),
    seq: payload.value('seq'),
    nodeId: payload.stringOr('nodeId'),
    nodeKind: payload.stringOr('nodeKind'),
    status: payload.stringOr('status'),
    attempt: payload.value('attempt'),
    reasonCode: payload.value('reasonCode'),
    waitUntil: payload.stringOr('waitUntil'),
    raisedPaperId: payload.dto('output').stringOr('paperId'),
    attempts: [
      for (final attempt in payload.list('attempts'))
        AutomationAttempt.fromPayload(attempt),
    ],
  );

  /// The step's own id, which replay names.
  final String id;
  final Object? seq;
  final String nodeId;
  final String nodeKind;
  final String status;
  final Object? attempt;
  final Object? reasonCode;
  final String waitUntil;

  /// The paper this step raised, empty when it raised none.
  final String raisedPaperId;
  final List<AutomationAttempt> attempts;

  /// The newest attempt that actually ran, which is the one that says
  /// what the step last did.
  AutomationAttempt? get lastAttempt {
    if (attempts.isEmpty) return null;
    final sorted = [...attempts]
      ..sort((a, b) => b.attemptNo.compareTo(a.attemptNo));
    return sorted.first;
  }
}
