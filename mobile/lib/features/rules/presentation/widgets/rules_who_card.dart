import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_answers.dart';
import 'package:flow_mobile/features/rules/presentation/cubit/rules_cubit.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rules_option_picker.dart';

/// Who can do what: every action for one person, allowed or refused,
/// with the rule that decided it.
class RulesWhoCard extends StatelessWidget {
  const RulesWhoCard({
    super.key,
    required this.strings,
    required this.data,
    required this.onUser,
  });

  final Strings strings;
  final RulesData data;
  final ValueChanged<String> onUser;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            t('rules.who.title'),
            style: flowText(Tk.tLg, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s1),
          Text(
            t('rules.who.intro'),
            style: flowText(Tk.tSm, color: Palette.muted),
          ),
          const SizedBox(height: Tk.s3),
          RulesOptionPicker(
            strings: t,
            label: t('rules.why.person'),
            value: data.whoUserId,
            options: data.reference.people,
            onChanged: onUser,
          ),
          if (data.whoBusy) ...[
            const SizedBox(height: Tk.s3),
            const FlowLoadingView(size: 32, inCard: true),
          ] else if (data.whoAnswer != null) ...[
            const SizedBox(height: Tk.s3),
            RulesWhoAnswer(strings: t, answer: data.whoAnswer!),
          ],
        ],
      ),
    );
  }
}

/// The who answer: the person, then one can/cannot row per action.
class RulesWhoAnswer extends StatelessWidget {
  const RulesWhoAnswer({
    super.key,
    required this.strings,
    required this.answer,
  });

  final Strings strings;
  final PersonAccess answer;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(answer.personName, style: flowText(Tk.tSm, w: FontWeight.w600)),
        for (final row in answer.rows) ...[
          const SizedBox(height: Tk.s2),
          Row(
            children: [
              Expanded(
                child: Text(Strings.ltr(row.action), style: flowText(Tk.tSm)),
              ),
              if (row.ruleCode.isNotEmpty)
                Flexible(
                  child: Text(
                    Strings.ltr(row.ruleCode),
                    style: flowText(Tk.tXs, color: Palette.subtle),
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              const SizedBox(width: Tk.s2),
              FlowBadge(
                t(row.allowed ? 'rules.who.allowed' : 'rules.who.refused'),
                tone: row.allowed ? Tone.success : Tone.neutral,
              ),
            ],
          ),
        ],
      ],
    );
  }
}
