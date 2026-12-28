import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/rules/data/dtos/rules_dto.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_answers.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_vocabulary.dart';

/// The why and who answers, parsed into named DTOs.
abstract final class RuleAnswersDto {
  static WhyAnswer why(PayloadDto payload) {
    final paper = payload.childOrNull('paper');
    final number = paper?.text('number');
    final typeCode = paper?.stringOr('typeCode') ?? '';
    return WhyAnswer(
      personName: payload.dto('person').stringOr('name'),
      paperLabel: paper == null
          ? ''
          : [?number, typeCode].where((part) => part.isNotEmpty).join(' · '),
      rows: [
        for (final row in payload.list('rows'))
          WhyRow(
            action: row.stringOr('action'),
            allowed: row.boolean('allowed'),
            reason: WhyReason.parse(row.stringOr('reason')),
            decidedBy: row.stringOr('decidedBy'),
            expired: row.strings('expired'),
            rules: [
              for (final entry in row.list('rules'))
                WhyRuleRow(
                  code: entry.stringOr('code'),
                  effect: RuleEffect.parse(entry.stringOr('effect')),
                  subject: RulesDto.subject(entry.dto('subject')),
                  action: entry.stringOr('action'),
                  resource: RulesDto.resource(entry.dto('resource')),
                  condition: RulesDto.condition(entry.childOrNull('condition')),
                  decided: entry.boolean('decided'),
                  hardDeny: entry.boolean('hardDeny'),
                  note: entry.stringOr('note'),
                ),
            ],
          ),
      ],
    );
  }

  static PersonAccess who(PayloadDto payload) => PersonAccess(
    personName: payload.dto('person').stringOr('name'),
    rows: [
      for (final row in payload.list('rows'))
        PersonAccessRow(
          action: row.stringOr('action'),
          allowed: row.boolean('allowed'),
          ruleCode: row.stringOr('ruleCode'),
          hardDeny: row.boolean('hardDeny'),
        ),
    ],
  );
}
