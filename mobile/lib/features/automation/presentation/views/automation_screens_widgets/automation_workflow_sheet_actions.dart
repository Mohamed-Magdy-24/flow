import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// The workflow sheet's cancel and save buttons.
class AutomationWorkflowSheetActions extends StatelessWidget {
  const AutomationWorkflowSheetActions({
    super.key,
    required this.t,
    required this.isCreate,
    required this.canSave,
    required this.onCancel,
    required this.onSave,
  });

  final Strings t;
  final bool isCreate;
  final bool canSave;
  final VoidCallback onCancel;
  final VoidCallback onSave;

  @override
  Widget build(BuildContext context) => Wrap(
    alignment: WrapAlignment.spaceBetween,
    spacing: Tk.s2,
    runSpacing: Tk.s2,
    children: [
      TextButton(onPressed: onCancel, child: Text(t('cancel'))),
      FilledButton(
        onPressed: canSave ? onSave : null,
        child: Text(isCreate ? t('automationWorkflowsCreate') : t('save')),
      ),
    ],
  );
}
