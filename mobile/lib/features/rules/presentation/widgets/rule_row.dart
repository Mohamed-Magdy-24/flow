import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/rules/domain/entities/access_rule.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_vocabulary.dart';
import 'package:flow_mobile/features/rules/presentation/dtos/rule_wording_dto.dart';

/// One rule in the list: the action it governs, who and what it covers,
/// its effect, and the condition, note and expiry it carries.
class RuleRow extends StatelessWidget {
  const RuleRow({
    super.key,
    required this.strings,
    required this.rule,
    required this.wording,
    required this.onEdit,
  });

  final Strings strings;
  final AccessRule rule;
  final RuleWordingDto wording;

  /// Null when the rule may not be edited here: generated rules belong
  /// to the access screen, and readers never edit.
  final VoidCallback? onEdit;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final condition = wording.condition(rule.condition);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: Tk.s3),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  Strings.ltr(rule.action),
                  style: flowText(Tk.tSm, w: FontWeight.w600),
                ),
              ),
              FlowBadge(
                t(rule.effect.labelKey),
                tone: rule.effect == RuleEffect.allow
                    ? Tone.success
                    : Tone.warning,
              ),
              if (rule.hardDeny) ...[
                const SizedBox(width: Tk.s2),
                FlowBadge(t('rules.effect.hardDeny'), tone: Tone.danger),
              ],
              if (onEdit != null)
                TextButton(onPressed: onEdit, child: Text(t('common.edit'))),
            ],
          ),
          const SizedBox(height: Tk.s1),
          Text(
            '${wording.subject(rule.subject)} · ${wording.resource(rule.resource)}',
            style: flowText(Tk.tSm, color: Palette.muted),
          ),
          if (condition.isNotEmpty) ...[
            const SizedBox(height: Tk.s1),
            Text(
              '${t('rules.column.when')}: $condition',
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
          ],
          if (rule.note.isNotEmpty) ...[
            const SizedBox(height: Tk.s1),
            Text(rule.note, style: flowText(Tk.tSm, color: Palette.muted)),
          ],
          const SizedBox(height: Tk.s1),
          RuleRowMeta(strings: t, rule: rule),
        ],
      ),
    );
  }
}

/// The quiet line under a rule: origin, order, expiry and code.
class RuleRowMeta extends StatelessWidget {
  const RuleRowMeta({super.key, required this.strings, required this.rule});

  final Strings strings;
  final AccessRule rule;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final expiry = rule.expiresAt == null
        ? t('rules.never')
        : formatDateTime(rule.expiresAt!.toLocal(), isAr: t.isAr);
    return Text(
      '${t(rule.origin.labelKey)} · ${t('rules.column.priority')} '
      '${rule.priority} · ${t('rules.column.expires')}: $expiry · '
      '${Strings.ltr(rule.code)}',
      style: flowText(Tk.tXs, color: Palette.subtle),
    );
  }
}
