import 'package:flow_mobile/features/rules/domain/entities/access_rule.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_answers.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_draft.dart';

/// The rules builder's server surface: the catalog, the change log, the
/// why and who answers, and the writes a checker may have to approve.
/// Reads need the rules-view capability; writes need rules-manage. The
/// server enforces both; the screen only hides what it may not offer.
abstract interface class RulesRepository {
  Future<RuleCatalog> catalog();

  Future<List<RuleHistoryEntry>> history();

  Future<RuleReferenceData> referenceData();

  Future<WhyAnswer> why({
    required String userId,
    String paperId = '',
    String action = '',
  });

  Future<PersonAccess> whoFor(String userId);

  Future<RuleWriteOutcome> create(RuleDraft draft);

  Future<RuleWriteOutcome> update(String id, RuleDraft draft);

  Future<RuleWriteOutcome> remove(String id);
}
