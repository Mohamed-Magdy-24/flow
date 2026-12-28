import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/rules/presentation/cubit/rule_draft_cubit.dart';

/// The draft rule's expiry: a moment after which it no longer applies,
/// or never. Picked as a date then a time, in the device's zone.
class RuleExpiryField extends StatelessWidget {
  const RuleExpiryField({
    super.key,
    required this.strings,
    required this.expiresAt,
  });

  final Strings strings;
  final DateTime? expiresAt;

  Future<void> _pick(BuildContext context) async {
    final cubit = context.read<RuleDraftCubit>();
    final now = DateTime.now();
    final date = await showDatePicker(
      context: context,
      initialDate: expiresAt?.toLocal() ?? now.add(const Duration(days: 30)),
      firstDate: now,
      lastDate: now.add(const Duration(days: 3650)),
    );
    if (date == null || !context.mounted) return;
    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(expiresAt?.toLocal() ?? now),
    );
    if (time == null) return;
    cubit.expiresAt(
      DateTime(date.year, date.month, date.day, time.hour, time.minute),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final cubit = context.read<RuleDraftCubit>();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          t('rules.field.expiry'),
          style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
        ),
        const SizedBox(height: Tk.s2),
        Row(
          children: [
            Expanded(
              child: Text(
                expiresAt == null
                    ? t('rules.never')
                    : formatDateTime(expiresAt!.toLocal(), isAr: t.isAr),
                style: flowText(Tk.tSm),
              ),
            ),
            OutlinedButton(
              onPressed: () => _pick(context),
              child: Text(t('common.choose')),
            ),
            if (expiresAt != null) ...[
              const SizedBox(width: Tk.s2),
              TextButton(
                onPressed: () => cubit.expiresAt(null),
                child: Text(t('rules.never')),
              ),
            ],
          ],
        ),
        const SizedBox(height: Tk.s1),
        Text(
          t('rules.field.expiryHint'),
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
      ],
    );
  }
}
