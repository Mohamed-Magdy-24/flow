import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// Autobuild's optional over-threshold extra approver: the amount and
/// the role added when a paper crosses it.
class CycleAutobuildThresholdRow extends StatelessWidget {
  const CycleAutobuildThresholdRow({
    super.key,
    required this.strings,
    required this.thresholdController,
    required this.roles,
    required this.thresholdRole,
    required this.onRole,
  });

  final Strings strings;
  final TextEditingController thresholdController;
  final List<String> roles;
  final String? thresholdRole;
  final ValueChanged<String?> onRole;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(
        child: TextField(
          controller: thresholdController,
          keyboardType: TextInputType.number,
          decoration: InputDecoration(
            labelText: strings('canvasAutobuildThreshold'),
          ),
        ),
      ),
      const SizedBox(width: Tk.s3),
      Expanded(
        child: DropdownButtonFormField<String>(
          initialValue: thresholdRole,
          isExpanded: true,
          decoration: InputDecoration(
            labelText: strings('canvasAutobuildThresholdRole'),
          ),
          items: [
            for (final role in roles.toSet())
              DropdownMenuItem(
                value: role,
                child: Text(
                  strings('roles.$role'),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
          ],
          onChanged: onRole,
        ),
      ),
    ],
  );
}
