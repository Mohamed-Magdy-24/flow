import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/budget_dto.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/budget_edit_dto.dart';

/// Opens the allocation editor for one budget line, as the web edits it
/// inline: an amount and Save, with an empty amount meaning no limit.
Future<void> showBudgetEditDialog(
  BuildContext context, {
  required Strings strings,
  required BudgetsCubit cubit,
  required BudgetCardDto line,
}) => showDialog<void>(
  context: context,
  builder: (_) => BudgetEditDialog(
    strings: strings,
    cubit: cubit,
    edit: BudgetEditDto.fromCard(line),
  ),
);

/// The allocation editor, owning its field. Saving and clearing both go
/// through the cubit; the dialog closes only when the server took it.
class BudgetEditDialog extends StatefulWidget {
  const BudgetEditDialog({
    super.key,
    required this.strings,
    required this.cubit,
    required this.edit,
  });

  final Strings strings;
  final BudgetsCubit cubit;
  final BudgetEditDto edit;

  @override
  State<BudgetEditDialog> createState() => _BudgetEditDialogState();
}

class _BudgetEditDialogState extends State<BudgetEditDialog> {
  late final _amount = TextEditingController(text: widget.edit.initialAmount);
  bool _saving = false;
  bool _invalid = false;

  @override
  void dispose() {
    _amount.dispose();
    super.dispose();
  }

  Future<void> _save(num allocated) async {
    setState(() => _saving = true);
    final saved = await widget.cubit.saveAllocation(
      widget.edit.allocationOf(allocated),
    );
    if (!mounted) return;
    if (saved) {
      Navigator.pop(context);
    } else {
      setState(() => _saving = false);
    }
  }

  void _confirm() {
    final allocated = parseBudgetAmount(_amount.text);
    if (allocated == null) {
      setState(() => _invalid = true);
      return;
    }
    _save(allocated);
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.strings;
    final edit = widget.edit;
    return AlertDialog(
      title: BudgetEditTitle(title: edit.title),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              '${edit.departmentName} · ${edit.yearLabel}',
              style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
            ),
            const SizedBox(height: Tk.s3),
            FlowField(
              label: '${t('budgetsAllocated')} (${edit.currency})',
              required: true,
              controller: _amount,
              keyboard: const TextInputType.numberWithOptions(decimal: true),
              errorText: _invalid ? t('budgetsInvalidAmount') : null,
              onChanged: (_) {
                if (_invalid) setState(() => _invalid = false);
              },
              onSubmitted: (_) {
                if (!_saving) _confirm();
              },
            ),
            const SizedBox(height: Tk.s2),
            Text(
              t('budgetsNoLimitHint'),
              style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
            ),
          ],
        ),
      ),
      actions: [
        if (edit.hasLimit)
          TextButton(
            onPressed: _saving ? null : () => _save(0),
            child: Text(t('budgetsClearLimit')),
          ),
        TextButton(
          onPressed: _saving ? null : () => Navigator.pop(context),
          child: Text(t('cancel')),
        ),
        FilledButton(
          onPressed: _saving ? null : _confirm,
          child: Text(t('save')),
        ),
      ],
    );
  }
}

/// The dialog's icon and title.
class BudgetEditTitle extends StatelessWidget {
  const BudgetEditTitle({super.key, required this.title});

  final String title;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      const Icon(LucideIcons.wallet, size: 18),
      const SizedBox(width: Tk.s2),
      Expanded(
        child: Text(title, style: flowText(Tk.tLg, w: FontWeight.w600)),
      ),
    ],
  );
}
