import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/confirm_dialog.dart';
import 'package:flow_mobile/features/rules/domain/entities/access_rule.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_answers.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_draft.dart';
import 'package:flow_mobile/features/rules/presentation/cubit/rule_draft_cubit.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rule_condition_editor.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rule_effect_field.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rule_expiry_field.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rule_resource_fields.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rule_subject_fields.dart';
import 'package:flow_mobile/features/rules/presentation/widgets/rules_option_picker.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_sheet.dart';

/// Opens the rule builder sheet for a new rule or a manual rule being
/// edited. Saving and deleting answer through the callbacks, which say
/// whether the server applied the write or held it for a checker.
Future<void> showRuleDraftSheet(
  BuildContext context, {
  required Strings strings,
  required RuleDraft draft,
  required RuleReferenceData reference,
  required List<RuleActionOption> actions,
  required Future<bool> Function(RuleDraft draft) onSave,
  required Future<bool> Function() onDelete,
  String deleteSentence = '',
}) => showModalBottomSheet<void>(
  context: context,
  isScrollControlled: true,
  backgroundColor: Palette.surface,
  builder: (_) => BlocProvider(
    create: (_) => RuleDraftCubit(draft),
    child: RuleDraftSheet(
      strings: strings,
      reference: reference,
      actions: actions,
      onSave: onSave,
      onDelete: onDelete,
      deleteSentence: deleteSentence,
    ),
  ),
);

class RuleDraftSheet extends StatelessWidget {
  const RuleDraftSheet({
    super.key,
    required this.strings,
    required this.reference,
    required this.actions,
    required this.onSave,
    required this.onDelete,
    this.deleteSentence = '',
  });

  final Strings strings;
  final RuleReferenceData reference;
  final List<RuleActionOption> actions;
  final Future<bool> Function(RuleDraft draft) onSave;
  final Future<bool> Function() onDelete;
  final String deleteSentence;

  Future<void> _save(BuildContext context, RuleDraft draft) async {
    if (await onSave(draft) && context.mounted) {
      Navigator.of(context).pop();
    }
  }

  Future<void> _delete(BuildContext context) async {
    final confirmed = await confirmDialog(
      context,
      strings,
      icon: LucideIcons.trash2,
      title: strings('common.delete'),
      body: deleteSentence,
      danger: true,
    );
    if (!confirmed || !context.mounted) return;
    if (await onDelete() && context.mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) =>
      BlocSelector<RuleDraftCubit, RuleDraft, RuleDraft>(
        selector: (draft) => draft,
        builder: (context, draft) =>
            RuleDraftForm(strings: strings, draft: draft, sheet: this),
      );
}

/// The builder form itself: subject, action, resource, effect,
/// condition, expiry, order and note, then cancel/save and delete.
class RuleDraftForm extends StatelessWidget {
  const RuleDraftForm({
    super.key,
    required this.strings,
    required this.draft,
    required this.sheet,
  });

  final Strings strings;
  final RuleDraft draft;
  final RuleDraftSheet sheet;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final cubit = context.read<RuleDraftCubit>();
    return AdminSheetLayout(
      title: t(draft.isNew ? 'rules.new' : 'rules.edit'),
      children: [
        const SizedBox(height: Tk.s4),
        RuleSubjectFields(strings: t, draft: draft, reference: sheet.reference),
        const SizedBox(height: Tk.s3),
        RulesCodePicker(
          strings: t,
          label: t('rules.field.action'),
          value: draft.action,
          codes: [for (final action in sheet.actions) action.code],
          labelOf: (code) => code,
          onChanged: cubit.action,
        ),
        const SizedBox(height: Tk.s3),
        RuleResourceFields(
          strings: t,
          draft: draft,
          reference: sheet.reference,
        ),
        const SizedBox(height: Tk.s3),
        RuleEffectField(strings: t, draft: draft),
        const SizedBox(height: Tk.s4),
        RuleConditionEditor(strings: t, draft: draft),
        const SizedBox(height: Tk.s4),
        RuleExpiryField(strings: t, expiresAt: draft.expiresAt),
        const SizedBox(height: Tk.s3),
        FlowField(
          label: t('rules.field.priority'),
          initialValue: '${draft.priority}',
          keyboard: const TextInputType.numberWithOptions(signed: true),
          onChanged: cubit.priority,
        ),
        const SizedBox(height: Tk.s3),
        FlowField(
          label: t('rules.field.note'),
          initialValue: draft.note,
          onChanged: cubit.note,
        ),
        const SizedBox(height: Tk.s4),
        AdminSheetActions(
          cancelLabel: t('common.cancel'),
          saveLabel: t('common.save'),
          onCancel: () => Navigator.of(context).pop(),
          onSave: draft.isComplete ? () => sheet._save(context, draft) : null,
        ),
        if (!draft.isNew)
          Align(
            alignment: AlignmentDirectional.centerEnd,
            child: TextButton(
              onPressed: () => sheet._delete(context),
              child: Text(
                t('common.delete'),
                style: flowText(Tk.tSm, color: Palette.danger),
              ),
            ),
          ),
      ],
    );
  }
}
