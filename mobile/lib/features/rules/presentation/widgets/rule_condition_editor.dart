import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/rules/domain/entities/access_rule.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_draft.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_vocabulary.dart';
import 'package:flow_mobile/features/rules/presentation/cubit/rule_draft_cubit.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rules_option_picker.dart';

/// When the draft rule applies: condition terms over the paper and the
/// person, joined by all or any. No terms means it always applies.
class RuleConditionEditor extends StatelessWidget {
  const RuleConditionEditor({
    super.key,
    required this.strings,
    required this.draft,
  });

  final Strings strings;
  final RuleDraft draft;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final cubit = context.read<RuleDraftCubit>();
    final condition = draft.condition;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          t('rules.condition.title'),
          style: flowText(Tk.tMd, w: FontWeight.w600),
        ),
        const SizedBox(height: Tk.s1),
        Text(
          t('rules.condition.intro'),
          style: flowText(Tk.tSm, color: Palette.muted),
        ),
        if (condition.terms.length > 1) ...[
          const SizedBox(height: Tk.s3),
          RulesCodePicker(
            strings: t,
            label: t('rules.condition.mode'),
            value: condition.mode.name,
            codes: [for (final mode in RuleConditionMode.values) mode.name],
            labelOf: (code) => t('rules.condition.$code'),
            onChanged: (code) => cubit.conditionMode(
              RuleConditionMode.values.firstWhere((m) => m.name == code),
            ),
          ),
        ],
        for (final term in condition.terms) ...[
          const SizedBox(height: Tk.s3),
          RuleConditionTermFields(strings: t, term: term),
        ],
        const SizedBox(height: Tk.s3),
        OutlinedButton(
          onPressed: cubit.addTerm,
          child: Text(t('rules.condition.add')),
        ),
      ],
    );
  }
}

/// One condition term: the fact it reads, how it compares, the value
/// (unless the operator needs none), and its remove button.
class RuleConditionTermFields extends StatelessWidget {
  const RuleConditionTermFields({
    super.key,
    required this.strings,
    required this.term,
  });

  final Strings strings;
  final RuleConditionTerm term;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final cubit = context.read<RuleDraftCubit>();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        RulesCodePicker(
          strings: t,
          label: t('rules.condition.fact'),
          value: term.fact,
          codes: RuleVocabulary.facts,
          labelOf: (code) => t('rules.fact.$code'),
          onChanged: (code) => cubit.termFact(term, code),
        ),
        const SizedBox(height: Tk.s3),
        RulesCodePicker(
          strings: t,
          label: t('rules.condition.op'),
          value: term.op,
          codes: RuleVocabulary.ops,
          labelOf: (code) => t('rules.op.$code'),
          onChanged: (code) => cubit.termOp(term, code),
        ),
        if (term.needsValue) ...[
          const SizedBox(height: Tk.s3),
          FlowField(
            key: ValueKey('rule-term-${term.id}'),
            label: t('rules.condition.value'),
          required: true,
            hint: term.isList ? t('rules.condition.listHint') : null,
            initialValue: term.value,
            keyboard: term.isNumeric
                ? const TextInputType.numberWithOptions(decimal: true)
                : null,
            onChanged: (value) => cubit.termValue(term, value),
          ),
        ],
        Align(
          alignment: AlignmentDirectional.centerEnd,
          child: TextButton(
            onPressed: () => cubit.removeTerm(term.id),
            child: Text(t('rules.condition.remove')),
          ),
        ),
      ],
    );
  }
}
