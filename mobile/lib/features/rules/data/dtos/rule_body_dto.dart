import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/pending_changes/data/dtos/pending_change_dto.dart';
import 'package:flow_mobile/features/rules/domain/entities/access_rule.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_draft.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_vocabulary.dart';

/// A draft written back out, and the maker-checker answer read back.
abstract final class RuleBodyDto {
  /// The maker-checker answer of a write: pending when the server held
  /// it for a checker (202), applied when it landed at once.
  static RuleWriteOutcome outcome(PayloadDto payload) =>
      RuleWriteOutcome(pending: PendingChangeDto.outcome(payload) != null);

  static Object? _conditionBody(RuleCondition condition) {
    final leaves = <Object?>[
      for (final term in condition.terms)
        if (term.fact.isNotEmpty && term.op.isNotEmpty) _leafBody(term),
    ];
    if (leaves.isEmpty) return null;
    if (leaves.length == 1) return leaves.single;
    return {condition.mode.name: leaves};
  }

  static Object _leafBody(RuleConditionTerm term) {
    if (!term.needsValue) return {'fact': term.fact, 'op': term.op};
    if (term.isList) {
      final parts = term.value
          .split(',')
          .map((part) => part.trim())
          .where((part) => part.isNotEmpty)
          .toList();
      return {
        'fact': term.fact,
        'op': term.op,
        'value': term.isNumeric
            ? [for (final part in parts) num.tryParse(part) ?? part]
            : parts,
      };
    }
    final numeric = term.isNumeric ? num.tryParse(term.value.trim()) : null;
    return {'fact': term.fact, 'op': term.op, 'value': numeric ?? term.value};
  }

  /// The write body: only the ids the chosen kinds name, as the server's
  /// strict schema requires.
  static Object body(RuleDraft draft) {
    final subject = draft.subject;
    final resource = draft.resource;
    return {
      'subject': {
        'kind': subject.kind.wire,
        if (subject.kind == RuleSubjectKind.person) 'userId': subject.userId,
        if (subject.kind == RuleSubjectKind.role) 'roleCode': subject.roleCode,
        if (subject.kind == RuleSubjectKind.factory) 'siteId': subject.siteId,
        if (subject.kind == RuleSubjectKind.department)
          'departmentId': subject.departmentId,
      },
      'action': draft.action,
      'resource': {
        'kind': resource.kind.wire,
        if (resource.kind == RuleResourceKind.factory ||
            resource.kind == RuleResourceKind.route)
          'siteId': resource.siteId,
        if (resource.kind == RuleResourceKind.route)
          'counterpartSiteId': resource.counterpartSiteId,
        if (resource.kind == RuleResourceKind.department)
          'departmentId': resource.departmentId,
        if (resource.kind == RuleResourceKind.documentType)
          'documentTypeId': resource.documentTypeId,
        if (resource.kind == RuleResourceKind.step) 'stepId': resource.stepId,
        if (resource.kind == RuleResourceKind.paper)
          'paperId': resource.paperId,
        if (resource.kind == RuleResourceKind.field) 'name': resource.name,
      },
      'condition': _conditionBody(draft.condition),
      'effect': draft.effect.wire,
      'hardDeny': draft.hardDeny,
      'priority': draft.priority,
      'expiresAt': draft.expiresAt?.toUtc().toIso8601String(),
      'note': draft.note.trim().isEmpty ? null : draft.note.trim(),
    };
  }
}
