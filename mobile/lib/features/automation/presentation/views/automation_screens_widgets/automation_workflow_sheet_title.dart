import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:material_ui/material_ui.dart';
/// The sheet's title: the new-workflow wording, or the workflow's own name.
class AutomationWorkflowSheetTitle extends StatelessWidget {
  const AutomationWorkflowSheetTitle({
    super.key,
    required this.strings,
    required this.name,
  });

  final Strings strings;
  final String? name;

  @override
  Widget build(BuildContext context) => Text(
    name ?? strings('automationWorkflowsNew'),
    style: flowText(Tk.tLg, w: FontWeight.w600),
  );
}
