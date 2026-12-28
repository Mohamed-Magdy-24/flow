import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_draft.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_vocabulary.dart';
import 'package:flow_mobile/features/rules/presentation/cubit/rule_draft_cubit.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rules_option_picker.dart';

/// Allow or deny, with the hard-deny warning a deny carries: a deny
/// written here is final unless the stored rule was the soft kind.
class RuleEffectField extends StatelessWidget {
  const RuleEffectField({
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
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        RulesCodePicker(
          strings: t,
          label: t('rules.field.effect'),
          value: draft.effect.wire,
          codes: [RuleEffect.allow.wire, RuleEffect.deny.wire],
          labelOf: (code) => t(RuleEffect.parse(code).labelKey),
          onChanged: (code) => cubit.effect(RuleEffect.parse(code)),
        ),
        if (draft.effect == RuleEffect.deny) ...[
          const SizedBox(height: Tk.s2),
          Text(
            t(
              draft.hardDeny
                  ? 'rules.field.denyIsFinal'
                  : 'rules.field.softDenyHint',
            ),
            style: flowText(Tk.tSm, color: Palette.muted),
          ),
        ],
      ],
    );
  }
}
