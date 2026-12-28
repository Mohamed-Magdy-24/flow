import 'package:flow_mobile/features/automation/domain/entities/automation_node_config.dart';

/// The wire shape of one card's settings: only the fields its kind (and,
/// for an action, its action) may carry under the server's strict
/// schemas, with the fields no editor shows preserved as they arrived.
/// Empty optionals are left out rather than sent blank, as the web does
/// by never writing them.
Map<String, Object?> automationConfigPayload(
  String kind,
  AutomationNodeConfig c,
) {
  Map<String, Object?> entries(List<AutomationConfigEntry> list) => {
    for (final entry in list) entry.key: entry.value,
  };
  final Map<String, Object?> base = switch (kind) {
    'trigger' => {
      'type': c.type.isEmpty ? 'paper_submitted' : c.type,
      if (c.condition case final condition?)
        if (!condition.isEmpty) 'condition': condition.toPayload(),
      if (c.statuses.isNotEmpty) 'statuses': c.statuses,
      if (c.field.isNotEmpty) 'field': c.field,
      if (c.scheduleKind.isNotEmpty)
        'schedule': c.scheduleKind == 'daily'
            ? {
                'kind': 'daily',
                'time': c.scheduleTime.isEmpty ? '08:00' : c.scheduleTime,
              }
            : {'kind': 'every_minutes', 'minutes': c.scheduleMinutes ?? 60},
      if (c.typeCodes.isNotEmpty) 'typeCodes': c.typeCodes,
    },
    'condition' => {
      if (c.condition case final condition?)
        if (!condition.isEmpty) 'condition': condition.toPayload(),
    },
    'wait' => {
      'kind': c.waitKind.isEmpty ? 'duration' : c.waitKind,
      if (c.waitKind == 'until') 'at': c.at else 'seconds': c.seconds ?? 0,
    },
    'loop' => {'items': c.items, 'maxIterations': c.maxIterations ?? 10},
    'action' => _actionPayload(c, entries),
    _ => const {},
  };
  return {
    ...base,
    if (c.comments.isNotEmpty)
      'comments': [for (final comment in c.comments) comment.toPayload()],
  };
}

Map<String, Object?> _actionPayload(
  AutomationNodeConfig c,
  Map<String, Object?> Function(List<AutomationConfigEntry>) entries,
) {
  final target = c.target.isEmpty ? 'trigger_paper' : c.target;
  return switch (c.action) {
    'set_field' => {
      'action': 'set_field',
      'target': target,
      'field': c.field,
      'value': c.value,
    },
    'assign_stage' => {
      'action': 'assign_stage',
      'target': target,
      'toUserId': ?c.toUserId,
      'toRole': ?c.toRole,
    },
    'decide' => {
      'action': 'decide',
      'target': target,
      'decision': c.decision.isEmpty ? 'approve' : c.decision,
      'comment': ?c.comment,
    },
    'webhook' => {
      'action': 'webhook',
      'url': c.url,
      'method': c.method.isEmpty ? 'POST' : c.method,
      'headers': entries(c.headers),
      'timeoutMs': ?c.timeoutMs,
      'body': c.body.isEmpty ? '{}' : c.body,
    },
    'notify' => {
      'action': 'notify',
      'audience': c.audience.isEmpty ? 'owner' : c.audience,
      'userId': ?c.userId,
      'role': ?c.role,
      'subjectEn': c.subjectEn,
      'subjectAr': c.subjectAr,
      'bodyEn': c.bodyEn,
      'bodyAr': c.bodyAr,
    },
    'start_workflow' => {
      'action': 'start_workflow',
      'workflowId': c.workflowId,
    },
    _ => {
      'action': 'create_paper',
      'typeCode': c.typeCode,
      'siteFrom': c.siteFrom.isEmpty ? 'trigger' : c.siteFrom,
      'siteId': ?c.siteId,
      'creatorFrom': c.creatorFrom.isEmpty ? 'acting_account' : c.creatorFrom,
      'creatorId': ?c.creatorId,
      'summary': c.summary,
      'amount': ?c.amount,
      'currency': ?c.currency,
      'values': entries(c.values),
      'submit': c.submit,
    },
  };
}
