import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/features/rules/domain/entities/access_rule.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_draft.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_vocabulary.dart';

/// The rule being written in the builder sheet. Every edit is a draft
/// transition; the sheet only renders the current draft.
class RuleDraftCubit extends Cubit<RuleDraft> {
  RuleDraftCubit(super.draft)
    : _nextTermId =
          draft.condition.terms.fold(
            -1,
            (top, term) => term.id > top ? term.id : top,
          ) +
          1;

  int _nextTermId;

  void subjectKind(RuleSubjectKind kind) => emit(state.withSubjectKind(kind));

  void subjectPerson(String userId) =>
      emit(state.withSubjectId(userId: userId));

  void subjectRole(String roleCode) =>
      emit(state.withSubjectId(roleCode: roleCode));

  void subjectSite(String siteId) => emit(state.withSubjectId(siteId: siteId));

  void subjectDepartment(String departmentId) =>
      emit(state.withSubjectId(departmentId: departmentId));

  void action(String action) => emit(state.copyWith(action: action));

  void resourceKind(RuleResourceKind kind) =>
      emit(state.withResourceKind(kind));

  void resourceSite(String siteId) =>
      emit(state.withResourceId(siteId: siteId));

  void resourceCounterpart(String siteId) =>
      emit(state.withResourceId(counterpartSiteId: siteId));

  void resourceDepartment(String departmentId) =>
      emit(state.withResourceId(departmentId: departmentId));

  void resourceType(String documentTypeId) =>
      emit(state.withResourceId(documentTypeId: documentTypeId));

  void resourceStage(String stepId) =>
      emit(state.withResourceId(stepId: stepId));

  void resourcePaper(String paperId) =>
      emit(state.withResourceId(paperId: paperId));

  void resourceField(String name) => emit(state.withResourceId(name: name));

  void effect(RuleEffect effect) => emit(state.withEffect(effect));

  void priority(String text) =>
      emit(state.copyWith(priority: int.tryParse(text.trim()) ?? 0));

  void note(String note) => emit(state.copyWith(note: note));

  void expiresAt(DateTime? expiry) => emit(
    expiry == null
        ? state.copyWith(clearExpiry: true)
        : state.copyWith(expiresAt: expiry),
  );

  void addTerm() => emit(state.withAddedTerm(_nextTermId++));

  void removeTerm(int id) => emit(state.withoutTerm(id));

  void termFact(RuleConditionTerm term, String fact) =>
      emit(state.withTerm(term.copyWith(fact: fact)));

  void termOp(RuleConditionTerm term, String op) =>
      emit(state.withTerm(term.copyWith(op: op)));

  void termValue(RuleConditionTerm term, String value) =>
      emit(state.withTerm(term.copyWith(value: value)));

  void conditionMode(RuleConditionMode mode) => emit(state.withMode(mode));
}
