import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/rules/data/dtos/rule_body_dto.dart';
import 'package:flow_mobile/features/rules/data/dtos/rules_dto.dart';
import 'package:flow_mobile/features/rules/domain/entities/access_rule.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_draft.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_vocabulary.dart';

PayloadDto ruleRow({
  String origin = 'manual',
  Object? condition,
  String effect = 'allow',
}) => PayloadDto({
  'id': 'r1',
  'code': 'manual:documents.approve:role:abcd1234',
  'subject': {'kind': 'role', 'roleCode': 'cfo'},
  'action': 'documents.approve',
  'resource': {'kind': 'documentType', 'documentTypeId': 't1'},
  'condition': condition,
  'effect': effect,
  'hardDeny': effect == 'deny',
  'priority': 5,
  'expiresAt': null,
  'origin': origin,
  'note': 'big papers',
});
void main() {
  test('catalog parses rules, actions and condition terms', () {
    final catalog = RulesDto.catalog(
      PayloadDto({
        'rules': [
          ruleRow(
            condition: {
              'any': [
                {'fact': 'paper.amount', 'op': 'gt', 'value': 50000},
                {
                  'fact': 'paper.status',
                  'op': 'in',
                  'value': ['PENDING', 'HELD'],
                },
                {'fact': 'paper.department', 'op': 'isNull'},
              ],
            },
          ),
          ruleRow(origin: 'generated'),
        ],
        'actions': [
          {'code': 'documents.approve', 'verb': 'approve'},
        ],
      }),
    );
    expect(catalog.manual, hasLength(1));
    expect(catalog.generatedCount, 1);
    expect(catalog.actions.single.code, 'documents.approve');
    final condition = catalog.rules.first.condition;
    expect(condition.mode, RuleConditionMode.any);
    expect(condition.terms.map((t) => t.value), ['50000', 'PENDING, HELD', '']);
    expect(condition.terms.last.needsValue, isFalse);
  });
  test('body names only the ids the kinds require, typed condition', () {
    final draft = RuleDraft.fresh('documents.approve')
        .withSubjectKind(RuleSubjectKind.role)
        .withSubjectId(roleCode: 'cfo')
        .withResourceKind(RuleResourceKind.step)
        .withResourceId(stepId: 'step-1')
        .withEffect(RuleEffect.deny)
        .copyWith(
          condition: const RuleCondition(
            mode: RuleConditionMode.all,
            terms: [
              RuleConditionTerm(
                id: 0,
                fact: 'paper.amount',
                op: 'lte',
                value: '9000',
              ),
              RuleConditionTerm(
                id: 1,
                fact: 'paper.step',
                op: 'in',
                value: '2, 3',
              ),
            ],
          ),
        );
    final body = RuleBodyDto.body(draft) as Map<String, Object?>;
    expect(body['subject'], {'kind': 'role', 'roleCode': 'cfo'});
    expect(body['resource'], {'kind': 'step', 'stepId': 'step-1'});
    expect(body['hardDeny'], isTrue);
    expect(body['condition'], {
      'all': [
        {'fact': 'paper.amount', 'op': 'lte', 'value': 9000},
        {
          'fact': 'paper.step',
          'op': 'in',
          'value': [2, 3],
        },
      ],
    });
  });
  test('outcome is pending only on the 202 maker-checker body', () {
    expect(
      RuleBodyDto.outcome(
        PayloadDto({
          'status': 'pending',
          'privilegeChangeRequestId': 'pc1',
          'diff': <Object?>[],
        }),
      ).pending,
      isTrue,
    );
    expect(
      RuleBodyDto.outcome(PayloadDto({'status': 'applied', 'id': 'r1'}))
          .pending,
      isFalse,
    );
    expect(RuleBodyDto.outcome(const PayloadDto.empty()).pending, isFalse);
  });
  test('draft completeness follows subject, resource and terms', () {
    final fresh = RuleDraft.fresh('documents.viewAmount');
    expect(fresh.isComplete, isFalse); // person unnamed
    final everyone = fresh.withSubjectKind(RuleSubjectKind.everyone);
    expect(everyone.isComplete, isTrue);
    final route = everyone
        .withResourceKind(RuleResourceKind.route)
        .withResourceId(siteId: 's1', counterpartSiteId: 's1');
    expect(route.isComplete, isFalse); // a route names two factories
    expect(route.withResourceId(counterpartSiteId: 's2').isComplete, isTrue);
    final termless = everyone.withAddedTerm(0);
    expect(termless.isComplete, isFalse); // value still empty
  });
}
