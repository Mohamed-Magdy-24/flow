import 'package:flow_mobile/features/rules/domain/entities/rule_vocabulary.dart';

/// Who a rule is about: the kind plus the one id that kind names.
class RuleSubject {
  const RuleSubject({
    required this.kind,
    this.userId,
    this.roleCode,
    this.siteId,
    this.departmentId,
  });

  final RuleSubjectKind kind;
  final String? userId;
  final String? roleCode;
  final String? siteId;
  final String? departmentId;
}

/// What a rule covers: the kind plus the ids that kind names.
class RuleResource {
  const RuleResource({
    required this.kind,
    this.siteId,
    this.departmentId,
    this.documentTypeId,
    this.stepId,
    this.paperId,
    this.name,
    this.counterpartSiteId,
  });

  final RuleResourceKind kind;
  final String? siteId;
  final String? departmentId;
  final String? documentTypeId;
  final String? stepId;
  final String? paperId;
  final String? name;
  final String? counterpartSiteId;
}

/// One condition term: a fact, an operator, and the value as typed.
/// [id] keeps a term's text field stable while terms come and go.
class RuleConditionTerm {
  const RuleConditionTerm({
    required this.id,
    required this.fact,
    required this.op,
    this.value = '',
  });

  final int id;
  final String fact;
  final String op;
  final String value;

  bool get needsValue => op != 'isNull' && op != 'notNull';
  bool get isList => op == 'in' || op == 'notIn';
  bool get isNumeric => fact == 'paper.amount' || fact == 'paper.step';

  RuleConditionTerm copyWith({String? fact, String? op, String? value}) =>
      RuleConditionTerm(
        id: id,
        fact: fact ?? this.fact,
        op: op ?? this.op,
        value: value ?? this.value,
      );
}

enum RuleConditionMode { all, any }

/// A rule's condition as the builder edits it: terms joined by all/any.
class RuleCondition {
  const RuleCondition({
    this.mode = RuleConditionMode.all,
    this.terms = const [],
  });

  final RuleConditionMode mode;
  final List<RuleConditionTerm> terms;

  bool get isEmpty => terms.isEmpty;
}

/// One stored rule, manual or written by the access screen.
class AccessRule {
  const AccessRule({
    required this.id,
    required this.code,
    required this.subject,
    required this.action,
    required this.resource,
    required this.condition,
    required this.effect,
    required this.hardDeny,
    required this.priority,
    required this.expiresAt,
    required this.origin,
    required this.note,
  });

  final String id;
  final String code;
  final RuleSubject subject;
  final String action;
  final RuleResource resource;
  final RuleCondition condition;
  final RuleEffect effect;
  final bool hardDeny;
  final int priority;
  final DateTime? expiresAt;
  final RuleOrigin origin;
  final String note;

  bool get editable => origin == RuleOrigin.manual;
}

/// One action the catalog offers a rule to govern.
class RuleActionOption {
  const RuleActionOption({
    required this.code,
    required this.verb,
    required this.area,
    required this.description,
  });

  final String code;
  final String verb;
  final String area;
  final String description;
}

/// The rules screen's catalog: every rule plus every governable action.
class RuleCatalog {
  const RuleCatalog({required this.rules, required this.actions});

  final List<AccessRule> rules;
  final List<RuleActionOption> actions;

  List<AccessRule> get manual => [
    for (final rule in rules)
      if (rule.origin == RuleOrigin.manual) rule,
  ];

  int get generatedCount => rules.length - manual.length;
}
