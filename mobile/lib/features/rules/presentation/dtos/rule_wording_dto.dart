import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/rules/domain/entities/access_rule.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_answers.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_vocabulary.dart';

/// A rule in words: who it is about, what it covers, and when it
/// applies, with ids resolved through the reference lists. An id the
/// lists do not know stays as its kind label, never an invented name.
class RuleWordingDto {
  const RuleWordingDto(this.strings, this.reference);

  final Strings strings;
  final RuleReferenceData reference;

  String subject(RuleSubject subject) {
    final t = strings;
    final name = switch (subject.kind) {
      RuleSubjectKind.person => reference.nameOf(
        reference.people,
        subject.userId,
        t.isAr,
      ),
      RuleSubjectKind.role =>
        subject.roleCode == null ? null : t('roles.${subject.roleCode}'),
      RuleSubjectKind.department => reference.nameOf(
        reference.departments,
        subject.departmentId,
        t.isAr,
      ),
      RuleSubjectKind.factory => reference.nameOf(
        reference.sites,
        subject.siteId,
        t.isAr,
      ),
      RuleSubjectKind.everyone || RuleSubjectKind.unknown => null,
    };
    final kind = t(subject.kind.labelKey);
    return name == null || name.isEmpty ? kind : '$kind: $name';
  }

  String resource(RuleResource resource) {
    final t = strings;
    final name = switch (resource.kind) {
      RuleResourceKind.factory => reference.nameOf(
        reference.sites,
        resource.siteId,
        t.isAr,
      ),
      RuleResourceKind.department => reference.nameOf(
        reference.departments,
        resource.departmentId,
        t.isAr,
      ),
      RuleResourceKind.documentType => reference.nameOf(
        reference.types,
        resource.documentTypeId,
        t.isAr,
      ),
      RuleResourceKind.step => reference.nameOf(
        reference.stages,
        resource.stepId,
        t.isAr,
      ),
      RuleResourceKind.paper => resource.paperId,
      RuleResourceKind.field ||
      RuleResourceKind.report ||
      RuleResourceKind.screen => resource.name,
      RuleResourceKind.route => _route(resource),
      RuleResourceKind.global ||
      RuleResourceKind.ownFactories ||
      RuleResourceKind.ownDepartment ||
      RuleResourceKind.unknown => null,
    };
    final kind = t(resource.kind.labelKey);
    return name == null || name.isEmpty ? kind : '$kind: $name';
  }

  String? _route(RuleResource resource) {
    final from = reference.nameOf(
      reference.sites,
      resource.siteId,
      strings.isAr,
    );
    final to = reference.nameOf(
      reference.sites,
      resource.counterpartSiteId,
      strings.isAr,
    );
    if (from == null && to == null) return null;
    return strings('rules.resourceWord.route')
        .replaceAll('{from}', from ?? '')
        .replaceAll('{to}', to ?? '');
  }

  /// The condition as a sentence, or empty when the rule always applies.
  String condition(RuleCondition condition) {
    final t = strings;
    final joiner = condition.mode == RuleConditionMode.any
        ? ' ${t('rules.condition.any')} '
        : ' ${t('rules.condition.all')} ';
    return condition.terms
        .map((term) {
          final fact = t('rules.fact.${term.fact}');
          final op = t('rules.op.${term.op}');
          return term.needsValue ? '$fact $op ${term.value}' : '$fact $op';
        })
        .join(joiner);
  }
}
