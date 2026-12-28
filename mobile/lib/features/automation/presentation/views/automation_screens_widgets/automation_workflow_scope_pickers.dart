import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_workflow_draft.dart';

/// The form's scope pickers: the factory the workflow is scoped to, who
/// is told when it fails, and the account it acts as.
class AutomationWorkflowScopePickers extends StatelessWidget {
  const AutomationWorkflowScopePickers({
    super.key,
    required this.t,
    required this.options,
    required this.siteId,
    required this.ownerUserId,
    required this.actingUserId,
    required this.onSiteChanged,
    required this.onOwnerChanged,
    required this.onActingChanged,
  });

  final Strings t;
  final AutomationFormOptions? options;
  final String siteId;
  final String ownerUserId;
  final String actingUserId;
  final ValueChanged<String> onSiteChanged;
  final ValueChanged<String> onOwnerChanged;
  final ValueChanged<String> onActingChanged;

  @override
  Widget build(BuildContext context) {
    final people = [
      for (final person in options?.people ?? const <AutomationPerson>[])
        FlowPickerOptionDto(value: person.id, label: person.fullName),
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        FlowPicker(
          label: t('automationWorkflowsFactory'),
          placeholder: t('automationWorkflowsAllFactories'),
          value: siteId,
          options: () => [
            FlowPickerOptionDto(
              value: '',
              label: t('automationWorkflowsAllFactories'),
            ),
            for (final site in options?.sites ?? const <AutomationSite>[])
              FlowPickerOptionDto(
                value: site.id,
                label: t.isAr ? site.nameAr : site.nameEn,
              ),
          ],
          onChanged: onSiteChanged,
        ),
        const SizedBox(height: Tk.s3),
        FlowPicker(
          label: t('automationWorkflowsOwner'),
          placeholder: '—',
          value: ownerUserId.isEmpty ? null : ownerUserId,
          options: () => people,
          onChanged: onOwnerChanged,
        ),
        const SizedBox(height: Tk.s3),
        FlowPicker(
          label: t('automationWorkflowsActingAccount'),
          placeholder: '—',
          value: actingUserId.isEmpty ? null : actingUserId,
          options: () => people,
          onChanged: onActingChanged,
        ),
        const SizedBox(height: Tk.s2),
        Text(
          t('automationWorkflowsActingHint'),
          style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
        ),
      ],
    );
  }
}
