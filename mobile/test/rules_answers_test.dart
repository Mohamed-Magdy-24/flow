import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/rules/data/dtos/rule_answers_dto.dart';
import 'package:flow_mobile/features/rules/data/dtos/rules_dto.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_answers.dart';
import 'package:flow_mobile/features/rules/presentation/dtos/rule_wording_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_capabilities_dto.dart';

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
  test('why and who answers parse verdicts and deciding rules', () {
    final why = RuleAnswersDto.why(
      PayloadDto({
        'person': {'id': 'u1', 'name': 'Mona'},
        'paper': {'id': 'd1', 'number': 'PCV-9', 'typeCode': 'PCV'},
        'rows': [
          {
            'action': 'documents.approve',
            'allowed': false,
            'reason': 'hard-deny',
            'decidedBy': 'manual:x',
            'expired': ['manual:old'],
            'rules': [
              {
                'code': 'manual:x',
                'effect': 'deny',
                'hardDeny': true,
                'decided': true,
                'subject': {'kind': 'everyone'},
                'action': 'documents.approve',
                'resource': {'kind': 'global'},
              },
            ],
          },
        ],
      }),
    );
    expect(why.paperLabel, 'PCV-9 · PCV');
    expect(why.rows.single.reason, WhyReason.hardDeny);
    expect(why.rows.single.rules.single.decided, isTrue);
    final who = RuleAnswersDto.who(
      PayloadDto({
        'person': {'name': 'Mona'},
        'rows': [
          {'action': 'documents.view', 'allowed': true, 'ruleCode': 'g1'},
        ],
      }),
    );
    expect(who.rows.single.allowed, isTrue);
    expect(who.rows.single.ruleCode, 'g1');
  });
  test('wording resolves names in English and Arabic', () {
    const reference = RuleReferenceData(
      types: [RuleOption(id: 't1', nameEn: 'Petty Cash', nameAr: 'نثرية')],
    );
    final rule = RulesDto.rule(ruleRow());
    final en = RuleWordingDto(const Strings('en'), reference);
    final ar = RuleWordingDto(const Strings('ar'), reference);
    expect(en.subject(rule.subject), contains('CFO'));
    expect(en.resource(rule.resource), contains('Petty Cash'));
    expect(ar.resource(rule.resource), contains('نثرية'));
    expect(ar.subject(rule.subject), isNot(contains('rules.')));
  });
  test('capabilities gate the drawer like the web guard', () {
    final viewOnly = ShellCapabilitiesDto.fromValues({'rulesView': true});
    expect(viewOnly.canOpenRules, isTrue);
    expect(viewOnly.rulesManage, isFalse);
    final manage = ShellCapabilitiesDto.fromValues({'rulesManage': true});
    expect(manage.canOpenRules, isTrue);
    expect(const ShellCapabilitiesDto.empty().canOpenRules, isFalse);
  });
}
