import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/rules/data/dtos/rule_answers_dto.dart';
import 'package:flow_mobile/features/rules/data/dtos/rule_body_dto.dart';
import 'package:flow_mobile/features/rules/data/dtos/rules_dto.dart';
import 'package:flow_mobile/features/rules/domain/entities/access_rule.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_answers.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_draft.dart';
import 'package:flow_mobile/features/rules/domain/repositories/rules_repository.dart';

class RulesRepositoryImpl implements RulesRepository {
  const RulesRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<RuleCatalog> catalog() async =>
      RulesDto.catalog(await _api.getDto(ApiPaths.rules));

  @override
  Future<List<RuleHistoryEntry>> history() async =>
      RulesDto.history(await _api.getDto(ApiPaths.ruleHistory));

  @override
  Future<RuleReferenceData> referenceData() async {
    final (people, sites, departments, types, stages) = await (
      _api.getDto(ApiPaths.users),
      _api.getDto(ApiPaths.sites),
      _api.getDto(ApiPaths.departments),
      _api.getDto(ApiPaths.documentTypes),
      _api.getDto(ApiPaths.ruleStages),
    ).wait;
    return RuleReferenceData(
      people: RulesDto.options(people),
      sites: RulesDto.options(sites, nameKey: 'name'),
      departments: RulesDto.options(departments, nameKey: 'name'),
      types: RulesDto.options(types, nameKey: 'name'),
      stages: RulesDto.stages(stages),
    );
  }

  @override
  Future<WhyAnswer> why({
    required String userId,
    String paperId = '',
    String action = '',
  }) async => RuleAnswersDto.why(
    await _api.getDto(
      ApiPaths.rulesWhy(userId: userId, paperId: paperId, action: action),
    ),
  );

  @override
  Future<PersonAccess> whoFor(String userId) async =>
      RuleAnswersDto.who(await _api.getDto(ApiPaths.rulesWhoPerson(userId)));

  @override
  Future<RuleWriteOutcome> create(RuleDraft draft) async => RuleBodyDto.outcome(
    await _api.postDto(ApiPaths.rules, RuleBodyDto.body(draft)),
  );

  @override
  Future<RuleWriteOutcome> update(String id, RuleDraft draft) async =>
      RuleBodyDto.outcome(
        await _api.patchDto(ApiPaths.rule(id), RuleBodyDto.body(draft)),
      );

  @override
  Future<RuleWriteOutcome> remove(String id) async =>
      RuleBodyDto.outcome(await _api.deleteDto(ApiPaths.rule(id)));
}
