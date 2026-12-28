import 'package:flow_mobile/features/rules/domain/entities/access_rule.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_vocabulary.dart';

export 'package:flow_mobile/features/rules/domain/entities/rule_write_outcome.dart';

/// A rule as the builder edits it, before it is saved. A null [editingId]
/// is a new rule. Switching subject/resource kind clears the ids the old
/// kind named, exactly as the web dialog does; switching effect to deny
/// makes it a hard deny unless the stored rule already said otherwise.
class RuleDraft {
  const RuleDraft({
    this.editingId,
    required this.subject,
    required this.action,
    required this.resource,
    required this.condition,
    required this.effect,
    required this.hardDeny,
    required this.priority,
    required this.expiresAt,
    required this.note,
  });

  factory RuleDraft.fresh(String action) => RuleDraft(
    subject: const RuleSubject(kind: RuleSubjectKind.person),
    action: action,
    resource: const RuleResource(kind: RuleResourceKind.global),
    condition: const RuleCondition(),
    effect: RuleEffect.allow,
    hardDeny: false,
    priority: 0,
    expiresAt: null,
    note: '',
  );

  /// The stage grant the cycle board links to, prefilled exactly as
  /// the web rules page prefills its `?stepId=` arrival: one named
  /// person, allowed to approve, on this stage alone. The person is
  /// still to choose, so the draft is incomplete until named.
  factory RuleDraft.stageGrant(String stepId) =>
      RuleDraft.fresh('documents.approve').copyWith(
        resource: RuleResource(kind: RuleResourceKind.step, stepId: stepId),
      );

  factory RuleDraft.of(AccessRule rule) => RuleDraft(
    editingId: rule.id,
    subject: rule.subject,
    action: rule.action,
    resource: rule.resource,
    condition: rule.condition,
    effect: rule.effect,
    hardDeny: rule.hardDeny,
    priority: rule.priority,
    expiresAt: rule.expiresAt,
    note: rule.note,
  );
  final String? editingId;
  final RuleSubject subject;
  final String action;
  final RuleResource resource;
  final RuleCondition condition;
  final RuleEffect effect;
  final bool hardDeny;
  final int priority;
  final DateTime? expiresAt;
  final String note;
  bool get isNew => editingId == null;
  RuleDraft copyWith({
    RuleSubject? subject,
    String? action,
    RuleResource? resource,
    RuleCondition? condition,
    RuleEffect? effect,
    bool? hardDeny,
    int? priority,
    DateTime? expiresAt,
    bool clearExpiry = false,
    String? note,
  }) => RuleDraft(
    editingId: editingId,
    subject: subject ?? this.subject,
    action: action ?? this.action,
    resource: resource ?? this.resource,
    condition: condition ?? this.condition,
    effect: effect ?? this.effect,
    hardDeny: hardDeny ?? this.hardDeny,
    priority: priority ?? this.priority,
    expiresAt: clearExpiry ? null : (expiresAt ?? this.expiresAt),
    note: note ?? this.note,
  );
  RuleDraft withSubjectKind(RuleSubjectKind kind) =>
      copyWith(subject: RuleSubject(kind: kind));
  RuleDraft withSubjectId({
    String? userId,
    String? roleCode,
    String? siteId,
    String? departmentId,
  }) => copyWith(
    subject: RuleSubject(
      kind: subject.kind,
      userId: userId ?? subject.userId,
      roleCode: roleCode ?? subject.roleCode,
      siteId: siteId ?? subject.siteId,
      departmentId: departmentId ?? subject.departmentId,
    ),
  );
  RuleDraft withResourceKind(RuleResourceKind kind) =>
      copyWith(resource: RuleResource(kind: kind));
  RuleDraft withResourceId({
    String? siteId,
    String? departmentId,
    String? documentTypeId,
    String? stepId,
    String? paperId,
    String? name,
    String? counterpartSiteId,
  }) => copyWith(
    resource: RuleResource(
      kind: resource.kind,
      siteId: siteId ?? resource.siteId,
      departmentId: departmentId ?? resource.departmentId,
      documentTypeId: documentTypeId ?? resource.documentTypeId,
      stepId: stepId ?? resource.stepId,
      paperId: paperId ?? resource.paperId,
      name: name ?? resource.name,
      counterpartSiteId: counterpartSiteId ?? resource.counterpartSiteId,
    ),
  );
  RuleDraft withEffect(RuleEffect next) =>
      copyWith(effect: next, hardDeny: next == RuleEffect.deny);
  RuleDraft withTerm(RuleConditionTerm term) => copyWith(
    condition: RuleCondition(
      mode: condition.mode,
      terms: [
        for (final current in condition.terms)
          if (current.id == term.id) term else current,
      ],
    ),
  );
  RuleDraft withoutTerm(int id) => copyWith(
    condition: RuleCondition(
      mode: condition.mode,
      terms: [
        for (final current in condition.terms)
          if (current.id != id) current,
      ],
    ),
  );
  RuleDraft withAddedTerm(int id) => copyWith(
    condition: RuleCondition(
      mode: condition.mode,
      terms: [
        ...condition.terms,
        RuleConditionTerm(id: id, fact: 'paper.amount', op: 'gt'),
      ],
    ),
  );
  RuleDraft withMode(RuleConditionMode mode) => copyWith(
    condition: RuleCondition(mode: mode, terms: condition.terms),
  );

  /// Whether the draft names everything its kinds require, so Save can
  /// stay disabled instead of sending a rule the server must refuse.
  bool get isComplete {
    if (action.isEmpty || effect == RuleEffect.unknown) return false;
    final subjectNamed = switch (subject.kind) {
      RuleSubjectKind.person => _named(subject.userId),
      RuleSubjectKind.role => _named(subject.roleCode),
      RuleSubjectKind.department => _named(subject.departmentId),
      RuleSubjectKind.factory => _named(subject.siteId),
      RuleSubjectKind.everyone => true,
      RuleSubjectKind.unknown => false,
    };
    if (!subjectNamed) return false;
    final resourceNamed = switch (resource.kind) {
      RuleResourceKind.factory => _named(resource.siteId),
      RuleResourceKind.department => _named(resource.departmentId),
      RuleResourceKind.documentType => _named(resource.documentTypeId),
      RuleResourceKind.step => _named(resource.stepId),
      RuleResourceKind.paper => _named(resource.paperId),
      RuleResourceKind.field => _named(resource.name),
      RuleResourceKind.route =>
        _named(resource.siteId) &&
            _named(resource.counterpartSiteId) &&
            resource.siteId != resource.counterpartSiteId,
      RuleResourceKind.global ||
      RuleResourceKind.ownFactories ||
      RuleResourceKind.ownDepartment => true,
      RuleResourceKind.report ||
      RuleResourceKind.screen ||
      RuleResourceKind.unknown => false,
    };
    if (!resourceNamed) return false;
    return condition.terms.every(
      (term) => !term.needsValue || term.value.trim().isNotEmpty,
    );
  }

  static bool _named(String? value) => value != null && value.trim().isNotEmpty;
}
