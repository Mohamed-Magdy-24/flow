import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/rules/domain/entities/access_rule.dart';
import 'package:flow_mobile/features/rules/presentation/cubit/rules_cubit.dart';
import 'package:flow_mobile/features/rules/presentation/dtos/rule_wording_dto.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rule_row.dart';

/// The rules themselves: search, the generated-rules toggle, the new
/// rule button for writers, and the rows. Manual rules show by default,
/// as on the web; the access screen's rules are one tap away.
class RulesListCard extends StatelessWidget {
  const RulesListCard({
    super.key,
    required this.strings,
    required this.data,
    required this.onFilter,
    required this.onToggleGenerated,
    required this.onNew,
    required this.onEdit,
  });

  final Strings strings;
  final RulesData data;
  final ValueChanged<String> onFilter;
  final VoidCallback onToggleGenerated;
  final VoidCallback onNew;
  final ValueChanged<AccessRule> onEdit;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final wording = RuleWordingDto(t, data.reference);
    final rules = data.visibleRules;
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            t('rules.listTitle'),
            style: flowText(Tk.tLg, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s3),
          FlowField(
            label: t('rules.search'),
            hint: t('rules.searchHint'),
            initialValue: data.filter,
            onChanged: onFilter,
          ),
          const SizedBox(height: Tk.s3),
          Wrap(
            spacing: Tk.s2,
            runSpacing: Tk.s2,
            children: [
              OutlinedButton(
                onPressed: onToggleGenerated,
                child: Text(
                  data.showGenerated
                      ? t('rules.generatedShown')
                      : t('rules.generatedToggle').replaceAll(
                          '{count}',
                          '${data.catalog.generatedCount}',
                        ),
                ),
              ),
              if (data.canWrite)
                FilledButton(onPressed: onNew, child: Text(t('rules.new'))),
            ],
          ),
          const SizedBox(height: Tk.s2),
          if (rules.isEmpty)
            FlowEmptyView(message: t('rules.manualOnly'))
          else
            for (final rule in rules) ...[
              const Divider(height: 1),
              RuleRow(
                strings: t,
                rule: rule,
                wording: wording,
                onEdit: data.canWrite && rule.editable
                    ? () => onEdit(rule)
                    : null,
              ),
            ],
        ],
      ),
    );
  }
}
