import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// Read-only mode for this person, switched on or off at once.
class CapabilityReadOnlyCard extends StatelessWidget {
  const CapabilityReadOnlyCard({
    super.key,
    required this.strings,
    required this.onReadOnly,
  });

  final Strings strings;
  final ValueChanged<bool> onReadOnly;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Icon(LucideIcons.lock, size: 16),
            const SizedBox(width: Tk.s2),
            Expanded(
              child: Text(
                strings('capabilities.readOnly'),
                style: flowText(Tk.tSm, w: FontWeight.w600),
              ),
            ),
          ],
        ),
        const SizedBox(height: Tk.s2),
        Text(
          strings('capabilities.readOnlyHint'),
          style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
        ),
        const SizedBox(height: Tk.s2),
        Wrap(
          spacing: Tk.s2,
          children: [
            OutlinedButton(
              onPressed: () => onReadOnly(true),
              child: Text(strings('capabilities.readOnlyOn')),
            ),
            OutlinedButton(
              onPressed: () => onReadOnly(false),
              child: Text(strings('capabilities.readOnlyOff')),
            ),
          ],
        ),
      ],
    ),
  );
}
