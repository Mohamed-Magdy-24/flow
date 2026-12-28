import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/rules/domain/entities/access_rule.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_answers.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_vocabulary.dart';

/// Parses the rules wire shapes into named DTOs and writes a draft back
/// out. Screens and cubits never read the raw payload.
abstract final class RulesDto {
  static RuleSubject subject(PayloadDto payload) => RuleSubject(
    kind: RuleSubjectKind.parse(payload.stringOr('kind')),
    userId: payload.text('userId'),
    roleCode: payload.text('roleCode'),
    siteId: payload.text('siteId'),
    departmentId: payload.text('departmentId'),
  );

  static RuleResource resource(PayloadDto payload) => RuleResource(
    kind: RuleResourceKind.parse(payload.stringOr('kind')),
    siteId: payload.text('siteId'),
    departmentId: payload.text('departmentId'),
    documentTypeId: payload.text('documentTypeId'),
    stepId: payload.text('stepId'),
    paperId: payload.text('paperId'),
    name: payload.text('name'),
    counterpartSiteId: payload.text('counterpartSiteId'),
  );

  /// A stored condition as builder terms: leaves in order, the top
  /// level's all/any as the mode, list values joined for editing.
  static RuleCondition condition(PayloadDto? payload, {int seed = 0}) {
    if (payload == null || payload.isEmpty) return const RuleCondition();
    final mode = payload.value('any') is List
        ? RuleConditionMode.any
        : RuleConditionMode.all;
    final terms = <RuleConditionTerm>[];
    void collect(PayloadDto node) {
      final nested = node.value('all') ?? node.value('any');
      if (nested is List) {
        for (final child in PayloadDto.listFromDynamic(nested)) {
          collect(child);
        }
        return;
      }
      final fact = node.text('fact');
      if (fact == null) return;
      final value = node.value('value');
      terms.add(
        RuleConditionTerm(
          id: seed + terms.length,
          fact: fact,
          op: node.stringOr('op', 'eq'),
          value: value is List
              ? value.map((entry) => '$entry').join(', ')
              : (value == null ? '' : '$value'),
        ),
      );
    }

    collect(payload);
    return RuleCondition(mode: mode, terms: terms);
  }

  static AccessRule rule(PayloadDto payload) => AccessRule(
    id: payload.stringOr('id'),
    code: payload.stringOr('code'),
    subject: subject(payload.dto('subject')),
    action: payload.stringOr('action'),
    resource: resource(payload.dto('resource')),
    condition: condition(payload.childOrNull('condition')),
    effect: RuleEffect.parse(payload.stringOr('effect')),
    hardDeny: payload.boolean('hardDeny'),
    priority: payload.integer('priority') ?? 0,
    expiresAt: DateTime.tryParse(payload.stringOr('expiresAt')),
    origin: RuleOrigin.parse(payload.stringOr('origin')),
    note: payload.stringOr('note'),
  );

  static RuleCatalog catalog(PayloadDto payload) => RuleCatalog(
    rules: [for (final row in payload.list('rules')) rule(row)],
    actions: [
      for (final row in payload.list('actions'))
        RuleActionOption(
          code: row.stringOr('code'),
          verb: row.stringOr('verb'),
          area: row.stringOr('area'),
          description: row.stringOr('description'),
        ),
    ],
  );

  static List<RuleHistoryEntry> history(PayloadDto payload) => [
    for (final row in payload.list('entries'))
      RuleHistoryEntry(
        at: DateTime.tryParse(row.stringOr('at')),
        actorName: row.stringOr('actorName'),
        action: row.stringOr('action'),
        beforeCode: row.dto('before').stringOr('code'),
        afterCode: row.dto('after').stringOr('code'),
      ),
  ];

  static List<RuleOption> options(
    PayloadDto payload, {
    String nameKey = 'fullName',
  }) => [
    for (final row in payload.list('items'))
      RuleOption(
        id: row.stringOr('id'),
        nameEn: row.stringOr(nameKey == 'fullName' ? 'fullName' : 'nameEn'),
        nameAr: row.stringOr(nameKey == 'fullName' ? 'fullName' : 'nameAr'),
      ),
  ];

  static List<RuleOption> stages(PayloadDto payload) => [
    for (final row in payload.list('items'))
      RuleOption(
        id: row.stringOr('id'),
        nameEn: row.stringOr('label'),
        nameAr: row.stringOr('label'),
      ),
  ];
}
