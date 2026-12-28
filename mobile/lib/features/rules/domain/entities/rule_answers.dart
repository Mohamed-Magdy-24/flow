import 'package:flow_mobile/features/rules/domain/entities/access_rule.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_vocabulary.dart';

/// A named thing a rule can point at: a person, a location, a
/// department, a document type or a cycle stage.
class RuleOption {
  const RuleOption({
    required this.id,
    required this.nameEn,
    required this.nameAr,
  });

  final String id;
  final String nameEn;
  final String nameAr;

  String label(bool isAr) {
    final name = isAr ? nameAr : nameEn;
    return name.isNotEmpty ? name : (isAr ? nameEn : nameAr);
  }
}

/// The reference lists the builder's pickers read, loaded once.
class RuleReferenceData {
  const RuleReferenceData({
    this.people = const [],
    this.sites = const [],
    this.departments = const [],
    this.types = const [],
    this.stages = const [],
  });

  final List<RuleOption> people;
  final List<RuleOption> sites;
  final List<RuleOption> departments;
  final List<RuleOption> types;
  final List<RuleOption> stages;

  String? nameOf(List<RuleOption> options, String? id, bool isAr) {
    if (id == null) return null;
    for (final option in options) {
      if (option.id == id) return option.label(isAr);
    }
    return null;
  }
}

/// One line of the rule change log: what changed, who, and when. The
/// snapshots carry the rule code the sentence names, as on the web.
class RuleHistoryEntry {
  const RuleHistoryEntry({
    required this.at,
    required this.actorName,
    required this.action,
    required this.beforeCode,
    required this.afterCode,
  });

  final DateTime? at;
  final String actorName;
  final String action;
  final String beforeCode;
  final String afterCode;
}

enum WhyReason {
  rule('rule'),
  hardDeny('hard-deny'),
  noMatchingRule('no-matching-rule'),
  unknown('');

  const WhyReason(this.wire);
  final String wire;

  static WhyReason parse(String wire) => values.firstWhere(
    (reason) => reason.wire == wire,
    orElse: () => WhyReason.unknown,
  );
}

/// One rule as the why answer lists it, marked when it decided.
class WhyRuleRow {
  const WhyRuleRow({
    required this.code,
    required this.effect,
    required this.subject,
    required this.action,
    required this.resource,
    required this.condition,
    required this.decided,
    required this.hardDeny,
    required this.note,
  });

  final String code;
  final RuleEffect effect;
  final RuleSubject subject;
  final String action;
  final RuleResource resource;
  final RuleCondition condition;
  final bool decided;
  final bool hardDeny;
  final String note;
}

/// The why answer for one action: allowed or refused, and by what.
class WhyRow {
  const WhyRow({
    required this.action,
    required this.allowed,
    required this.reason,
    required this.decidedBy,
    required this.rules,
    required this.expired,
  });

  final String action;
  final bool allowed;
  final WhyReason reason;
  final String decidedBy;
  final List<WhyRuleRow> rules;
  final List<String> expired;
}

class WhyAnswer {
  const WhyAnswer({
    required this.personName,
    required this.paperLabel,
    required this.rows,
  });

  final String personName;
  final String paperLabel;
  final List<WhyRow> rows;
}

/// One action in the who-can-do-what answer for a person.
class PersonAccessRow {
  const PersonAccessRow({
    required this.action,
    required this.allowed,
    required this.ruleCode,
    required this.hardDeny,
  });

  final String action;
  final bool allowed;
  final String ruleCode;
  final bool hardDeny;
}

class PersonAccess {
  const PersonAccess({required this.personName, required this.rows});

  final String personName;
  final List<PersonAccessRow> rows;
}
