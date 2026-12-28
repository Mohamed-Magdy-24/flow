import 'package:flow_mobile/features/automation/domain/entities/automation_condition.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_node_comment.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_node_config.dart';

const Object _unset = Object();

/// One inspector edit to a card's settings: only the fields named here
/// change, everything else — including what no editor shows — rides
/// through. Nullable settings use a sentinel so clearing one is an edit,
/// not an absence of one.
final class AutomationConfigPatch {
  const AutomationConfigPatch({
    this.type,
    this.condition = _unset,
    this.statuses,
    this.field,
    this.scheduleKind,
    this.scheduleMinutes = _unset,
    this.scheduleTime,
    this.action,
    this.typeCode,
    this.siteId = _unset,
    this.summary,
    this.amount = _unset,
    this.submit,
    this.target,
    this.value,
    this.toRole = _unset,
    this.decision,
    this.comment = _unset,
    this.url,
    this.method,
    this.body,
    this.audience,
    this.userId = _unset,
    this.role = _unset,
    this.subjectEn,
    this.subjectAr,
    this.bodyEn,
    this.bodyAr,
    this.workflowId,
    this.waitKind,
    this.seconds = _unset,
    this.at,
    this.items,
    this.maxIterations = _unset,
    this.comments,
  });

  final String? type;
  final Object? condition;
  final List<String>? statuses;
  final String? field;
  final String? scheduleKind;
  final Object? scheduleMinutes;
  final String? scheduleTime;
  final String? action;
  final String? typeCode;
  final Object? siteId;
  final String? summary;
  final Object? amount;
  final bool? submit;
  final String? target;
  final String? value;
  final Object? toRole;
  final String? decision;
  final Object? comment;
  final String? url;
  final String? method;
  final String? body;
  final String? audience;
  final Object? userId;
  final Object? role;
  final String? subjectEn;
  final String? subjectAr;
  final String? bodyEn;
  final String? bodyAr;
  final String? workflowId;
  final String? waitKind;
  final Object? seconds;
  final String? at;
  final String? items;
  final Object? maxIterations;
  final List<AutomationNodeComment>? comments;

  AutomationNodeConfig apply(AutomationNodeConfig c) => AutomationNodeConfig(
    type: type ?? c.type,
    condition: identical(condition, _unset)
        ? c.condition
        : condition as AutomationCondition?,
    statuses: statuses ?? c.statuses,
    field: field ?? c.field,
    scheduleKind: scheduleKind ?? c.scheduleKind,
    scheduleMinutes: identical(scheduleMinutes, _unset)
        ? c.scheduleMinutes
        : scheduleMinutes as int?,
    scheduleTime: scheduleTime ?? c.scheduleTime,
    typeCodes: c.typeCodes,
    action: action ?? c.action,
    typeCode: typeCode ?? c.typeCode,
    // A create-paper card the web left blank still needs the two
    // required choices; the inspector's displayed defaults become real
    // on first edit instead of failing the save unseen.
    siteFrom: c.siteFrom.isEmpty ? 'trigger' : c.siteFrom,
    siteId: identical(siteId, _unset) ? c.siteId : siteId as String?,
    creatorFrom: c.creatorFrom.isEmpty ? 'acting_account' : c.creatorFrom,
    creatorId: c.creatorId,
    summary: summary ?? c.summary,
    amount: identical(amount, _unset) ? c.amount : amount as String?,
    currency: c.currency,
    values: c.values,
    submit: submit ?? c.submit,
    target: target ?? c.target,
    value: value ?? c.value,
    toUserId: c.toUserId,
    toRole: identical(toRole, _unset) ? c.toRole : toRole as String?,
    decision: decision ?? c.decision,
    comment: identical(comment, _unset) ? c.comment : comment as String?,
    url: url ?? c.url,
    method: method ?? c.method,
    headers: c.headers,
    timeoutMs: c.timeoutMs,
    body: body ?? c.body,
    audience: audience ?? c.audience,
    userId: identical(userId, _unset) ? c.userId : userId as String?,
    role: identical(role, _unset) ? c.role : role as String?,
    subjectEn: subjectEn ?? c.subjectEn,
    subjectAr: subjectAr ?? c.subjectAr,
    bodyEn: bodyEn ?? c.bodyEn,
    bodyAr: bodyAr ?? c.bodyAr,
    workflowId: workflowId ?? c.workflowId,
    waitKind: waitKind ?? c.waitKind,
    seconds: identical(seconds, _unset) ? c.seconds : seconds as int?,
    at: at ?? c.at,
    items: items ?? c.items,
    maxIterations: identical(maxIterations, _unset)
        ? c.maxIterations
        : maxIterations as int?,
    comments: comments ?? c.comments,
  );
}
