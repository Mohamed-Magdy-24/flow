import 'package:flow_mobile/core/domain/payload_dto.dart';

/// One automation workflow as the server sent it: its names, state, the
/// published version, what wakes it and its last-day counts. A piece the
/// server left out stays empty/null so the UI hides it or prints the
/// sentence for "never published" instead of an invented value.
final class AutomationWorkflow {
  const AutomationWorkflow({
    required this.id,
    required this.nameAr,
    required this.nameEn,
    required this.status,
    required this.versionNo,
    required this.triggerType,
    required this.failed24h,
    required this.deadSteps,
    this.siteId = '',
    this.ownerUserId = '',
    this.actingUserId = '',
  });

  factory AutomationWorkflow.fromPayload(PayloadDto payload) =>
      AutomationWorkflow(
        id: payload.stringOr('id'),
        nameAr: payload.stringOr('nameAr'),
        nameEn: payload.stringOr('nameEn'),
        status: payload.stringOr('status'),
        versionNo: payload.dto('version').string('versionNo'),
        triggerType: payload.dto('trigger').value('type'),
        failed24h: payload.dto('stats').integer('failed24h') ?? 0,
        deadSteps: payload.dto('stats').integer('deadSteps') ?? 0,
        siteId: payload.stringOr('siteId'),
        ownerUserId: payload.stringOr('ownerUserId'),
        actingUserId: payload.stringOr('actingUserId'),
      );

  final String id;
  final String nameAr;
  final String nameEn;
  final String status;

  /// The published version's number as sent; null when never published.
  final String? versionNo;

  /// The trigger kind code, as sent; the catalogue names it for a person.
  final Object? triggerType;
  final int failed24h;
  final int deadSteps;

  /// The factory it is scoped to; empty means every factory.
  final String siteId;

  /// Who is told when it fails, and the account it acts as.
  final String ownerUserId;
  final String actingUserId;
}

/// One automation run as the server sent it. Timestamps stay as sent;
/// the reader's language and clock are applied where the line is made.
final class AutomationRun {
  const AutomationRun({
    required this.id,
    required this.workflowId,
    required this.status,
    required this.documentNumber,
    required this.versionNo,
    required this.startedAt,
    required this.createdAt,
    required this.finishedAt,
    required this.reasonCode,
    required this.error,
  });

  factory AutomationRun.fromPayload(PayloadDto payload) => AutomationRun(
    id: payload.stringOr('id'),
    workflowId: payload.stringOr('workflowId'),
    status: payload.stringOr('status'),
    documentNumber: payload.stringOr('documentNumber'),
    versionNo: payload.string('versionNo'),
    startedAt: payload.value('startedAt'),
    createdAt: payload.value('createdAt'),
    finishedAt: payload.stringOr('finishedAt'),
    reasonCode: payload.value('reasonCode'),
    error: payload.stringOr('error'),
  );

  final String id;
  final String workflowId;
  final String status;
  final String documentNumber;
  final String? versionNo;
  final Object? startedAt;
  final Object? createdAt;

  /// Empty while the run is still going; its duration is then measured
  /// to now, like the web.
  final String finishedAt;

  /// The reason code as sent; the catalogue turns it into a sentence.
  final Object? reasonCode;
  final String error;

  /// When the run began, for display: its start, or its creation when
  /// the server sent no start.
  Object? get beganAt => startedAt ?? createdAt;
}
