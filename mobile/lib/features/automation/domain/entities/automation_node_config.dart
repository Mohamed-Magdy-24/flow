import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_condition.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_node_comment.dart';

/// One key/value pair a config carries as a map on the wire (`values` on a
/// create-paper card, `headers` on a webhook card), held as a typed entry
/// so no raw map reaches presentation and nothing is dropped on save.
final class AutomationConfigEntry {
  const AutomationConfigEntry({required this.key, required this.value});

  final String key;
  final String value;
}

/// A canvas card's settings, typed across every kind the web inspector
/// edits plus the fields it never shows (`siteFrom`, `values`, `headers`,
/// `timeoutMs`, `typeCodes`, …), which ride through untouched so saving
/// from the phone cannot strip what the web or an import set. Parsing
/// happens here, once; `automationConfigPayload` emits the wire shape.
final class AutomationNodeConfig {
  const AutomationNodeConfig({
    this.type = '',
    this.condition,
    this.statuses = const [],
    this.field = '',
    this.scheduleKind = '',
    this.scheduleMinutes,
    this.scheduleTime = '',
    this.typeCodes = const [],
    this.action = '',
    this.typeCode = '',
    this.siteFrom = '',
    this.siteId,
    this.creatorFrom = '',
    this.creatorId,
    this.summary = '',
    this.amount,
    this.currency,
    this.values = const [],
    this.submit = false,
    this.target = '',
    this.value = '',
    this.toUserId,
    this.toRole,
    this.decision = '',
    this.comment,
    this.url = '',
    this.method = '',
    this.headers = const [],
    this.timeoutMs,
    this.body = '',
    this.audience = '',
    this.userId,
    this.role,
    this.subjectEn = '',
    this.subjectAr = '',
    this.bodyEn = '',
    this.bodyAr = '',
    this.workflowId = '',
    this.waitKind = '',
    this.seconds,
    this.at = '',
    this.items = '',
    this.maxIterations,
    this.comments = const [],
  });

  factory AutomationNodeConfig.fromPayload(PayloadDto config) {
    final schedule = config.dto('schedule');
    List<AutomationConfigEntry> entries(String key) => [
      for (final entry in config.dto(key).entries)
        AutomationConfigEntry(key: entry.key, value: '${entry.value ?? ''}'),
    ];
    int? whole(String key) => config.decimal(key)?.round();
    return AutomationNodeConfig(
      type: config.stringOr('type'),
      condition: config.value('condition') == null
          ? null
          : AutomationCondition.fromPayload(config.dto('condition')),
      statuses: config.strings('statuses'),
      field: config.stringOr('field'),
      scheduleKind: schedule.stringOr('kind'),
      scheduleMinutes: schedule.decimal('minutes')?.round(),
      scheduleTime: schedule.stringOr('time'),
      typeCodes: config.strings('typeCodes'),
      action: config.stringOr('action'),
      typeCode: config.stringOr('typeCode'),
      siteFrom: config.stringOr('siteFrom'),
      siteId: config.string('siteId'),
      creatorFrom: config.stringOr('creatorFrom'),
      creatorId: config.string('creatorId'),
      summary: config.stringOr('summary'),
      amount: config.string('amount'),
      currency: config.string('currency'),
      values: entries('values'),
      submit: config.value('submit') == true,
      target: config.stringOr('target'),
      value: config.stringOr('value'),
      toUserId: config.string('toUserId'),
      toRole: config.string('toRole'),
      decision: config.stringOr('decision'),
      comment: config.string('comment'),
      url: config.stringOr('url'),
      method: config.stringOr('method'),
      headers: entries('headers'),
      timeoutMs: whole('timeoutMs'),
      body: config.stringOr('body'),
      audience: config.stringOr('audience'),
      userId: config.string('userId'),
      role: config.string('role'),
      subjectEn: config.stringOr('subjectEn'),
      subjectAr: config.stringOr('subjectAr'),
      bodyEn: config.stringOr('bodyEn'),
      bodyAr: config.stringOr('bodyAr'),
      workflowId: config.stringOr('workflowId'),
      waitKind: config.stringOr('kind'),
      seconds: whole('seconds'),
      at: config.stringOr('at'),
      items: config.stringOr('items'),
      maxIterations: whole('maxIterations'),
      comments: [
        for (final comment in config.list('comments'))
          if (comment.stringOr('body').isNotEmpty)
            AutomationNodeComment(
              id: comment.stringOr('id'),
              authorId: comment.stringOr('authorId'),
              authorName: comment.stringOr('authorName'),
              body: comment.stringOr('body'),
              at: comment.stringOr('at'),
            ),
      ],
    );
  }

  /// What a card added on the phone starts as: the defaults the web
  /// inspector displays, stored honestly instead of shown-but-unsaved.
  factory AutomationNodeConfig.seed(String kind) => switch (kind) {
    'trigger' => const AutomationNodeConfig(type: 'paper_submitted'),
    'condition' => AutomationNodeConfig(
      condition: AutomationCondition.leaf(
        field: 'paper.amount',
        cmp: 'gt',
        value: '',
      ),
    ),
    'action' => const AutomationNodeConfig(
      action: 'create_paper',
      siteFrom: 'trigger',
      creatorFrom: 'acting_account',
    ),
    'wait' => const AutomationNodeConfig(waitKind: 'duration', seconds: 0),
    'loop' => const AutomationNodeConfig(items: '', maxIterations: 10),
    _ => const AutomationNodeConfig(),
  };

  final String type;
  final AutomationCondition? condition;
  final List<String> statuses;
  final String field;
  final String scheduleKind;
  final int? scheduleMinutes;
  final String scheduleTime;
  final List<String> typeCodes;
  final String action;
  final String typeCode;
  final String siteFrom;
  final String? siteId;
  final String creatorFrom;
  final String? creatorId;
  final String summary;
  final String? amount;
  final String? currency;
  final List<AutomationConfigEntry> values;
  final bool submit;
  final String target;
  final String value;
  final String? toUserId;
  final String? toRole;
  final String decision;
  final String? comment;
  final String url;
  final String method;
  final List<AutomationConfigEntry> headers;
  final int? timeoutMs;
  final String body;
  final String audience;
  final String? userId;
  final String? role;
  final String subjectEn;
  final String subjectAr;
  final String bodyEn;
  final String bodyAr;
  final String workflowId;
  final String waitKind;
  final int? seconds;
  final String at;
  final String items;
  final int? maxIterations;
  final List<AutomationNodeComment> comments;
}
