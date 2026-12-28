import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/rules/presentation/cubit/rules_cubit.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rules_option_picker.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rules_why_answer.dart';

/// The why panel: one person, an optional paper, one action — which
/// rules applied, in order, and which one decided.
class RulesWhyCard extends StatelessWidget {
  const RulesWhyCard({
    super.key,
    required this.strings,
    required this.data,
    required this.onUser,
    required this.onPaper,
    required this.onAction,
    required this.onAsk,
  });

  final Strings strings;
  final RulesData data;
  final ValueChanged<String> onUser;
  final ValueChanged<String> onPaper;
  final ValueChanged<String> onAction;
  final VoidCallback onAsk;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            t('rules.why.title'),
            style: flowText(Tk.tLg, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s1),
          Text(
            t('rules.why.intro'),
            style: flowText(Tk.tSm, color: Palette.muted),
          ),
          const SizedBox(height: Tk.s3),
          RulesOptionPicker(
            strings: t,
            label: t('rules.why.person'),
            value: data.whyUserId,
            options: data.reference.people,
            onChanged: onUser,
          ),
          const SizedBox(height: Tk.s3),
          FlowField(
            label: t('rules.why.paper'),
            hint: t('rules.why.paperHint'),
            initialValue: data.whyPaperId,
            onChanged: onPaper,
          ),
          const SizedBox(height: Tk.s3),
          RulesCodePicker(
            strings: t,
            label: t('rules.why.action'),
            value: data.whyAction,
            codes: [for (final action in data.catalog.actions) action.code],
            labelOf: (code) => code,
            onChanged: onAction,
          ),
          const SizedBox(height: Tk.s3),
          FilledButton(
            onPressed: data.whyUserId.isEmpty || data.whyBusy ? null : onAsk,
            child: Text(t('rules.why.ask')),
          ),
          if (data.whyAnswer != null) ...[
            const SizedBox(height: Tk.s3),
            RulesWhyAnswer(strings: t, data: data, answer: data.whyAnswer!),
          ],
        ],
      ),
    );
  }
}
