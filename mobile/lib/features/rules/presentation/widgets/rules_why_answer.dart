import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_answers.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_vocabulary.dart';
import 'package:flow_mobile/features/rules/presentation/cubit/rules_cubit.dart';
import 'package:flow_mobile/features/rules/presentation/dtos/rule_wording_dto.dart';

/// The why answer: who it is about, then one verdict per action.
class RulesWhyAnswer extends StatelessWidget {
  const RulesWhyAnswer({
    super.key,
    required this.strings,
    required this.data,
    required this.answer,
  });

  final Strings strings;
  final RulesData data;
  final WhyAnswer answer;

  @override
  Widget build(BuildContext context) {
    final wording = RuleWordingDto(strings, data.reference);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          answer.paperLabel.isEmpty
              ? answer.personName
              : '${answer.personName} · ${answer.paperLabel}',
          style: flowText(Tk.tSm, w: FontWeight.w600),
        ),
        for (final row in answer.rows)
          RulesWhyRow(strings: strings, row: row, wording: wording),
      ],
    );
  }
}

/// One action's verdict: allowed or refused, the sentence that explains
/// it, the rules that applied, and any that had run out.
class RulesWhyRow extends StatelessWidget {
  const RulesWhyRow({
    super.key,
    required this.strings,
    required this.row,
    required this.wording,
  });

  final Strings strings;
  final WhyRow row;
  final RuleWordingDto wording;

  String get _sentence {
    final t = strings;
    return switch (row.reason) {
      WhyReason.hardDeny => t(
        'rules.why.hardDenySentence',
      ).replaceAll('{code}', row.decidedBy),
      WhyReason.rule => t(
        'rules.why.ruleSentence',
      ).replaceAll('{code}', row.decidedBy),
      WhyReason.noMatchingRule ||
      WhyReason.unknown => t('rules.why.noRuleSentence'),
    };
  }

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s3),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  Strings.ltr(row.action),
                  style: flowText(Tk.tSm, w: FontWeight.w600),
                ),
              ),
              FlowBadge(
                t(row.allowed ? 'rules.why.allowed' : 'rules.why.refused'),
                tone: row.allowed ? Tone.success : Tone.danger,
              ),
            ],
          ),
          const SizedBox(height: Tk.s1),
          Text(_sentence, style: flowText(Tk.tSm, color: Palette.muted)),
          for (final rule in row.rules)
            RulesWhyRuleLine(strings: t, rule: rule, wording: wording),
          if (row.expired.isNotEmpty) ...[
            const SizedBox(height: Tk.s1),
            Text(
              t('rules.why.expired')
                  .replaceAll('{codes}', row.expired.join(', ')),
              style: flowText(Tk.tXs, color: Palette.subtle),
            ),
          ],
        ],
      ),
    );
  }
}

/// One applied rule inside a why verdict, marked when it decided.
class RulesWhyRuleLine extends StatelessWidget {
  const RulesWhyRuleLine({
    super.key,
    required this.strings,
    required this.rule,
    required this.wording,
  });

  final Strings strings;
  final WhyRuleRow rule;
  final RuleWordingDto wording;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final condition = wording.condition(rule.condition);
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s2),
      child: Wrap(
        spacing: Tk.s2,
        runSpacing: Tk.s1,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          FlowBadge(
            t(rule.effect.labelKey),
            tone: rule.effect == RuleEffect.allow ? Tone.success : Tone.warning,
          ),
          if (rule.hardDeny)
            FlowBadge(t('rules.effect.hardDeny'), tone: Tone.danger),
          if (rule.decided) FlowBadge(t('rules.why.decided'), tone: Tone.info),
          Text(
            '${wording.subject(rule.subject)} · ${wording.resource(rule.resource)}'
            '${condition.isEmpty ? '' : ' · $condition'} · ${Strings.ltr(rule.code)}',
            style: flowText(Tk.tSm, color: Palette.muted),
          ),
        ],
      ),
    );
  }
}
