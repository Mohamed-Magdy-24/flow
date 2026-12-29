import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// Build from the picked roles, or copy the cycle as it stands.
class CycleAutobuildActions extends StatelessWidget {
  const CycleAutobuildActions({
    super.key,
    required this.strings,
    required this.canBuild,
    required this.busy,
    required this.onBuild,
    required this.onCopy,
  });

  final Strings strings;
  final bool canBuild;
  final bool busy;
  final VoidCallback onBuild;
  final VoidCallback onCopy;

  @override
  Widget build(BuildContext context) => Wrap(
    spacing: Tk.s3,
    children: [
      FilledButton.icon(
        onPressed: canBuild ? onBuild : null,
        icon: const Icon(Icons.auto_fix_high, size: 16),
        label: Text(strings('canvasAutobuildBuild')),
      ),
      OutlinedButton.icon(
        onPressed: busy ? null : onCopy,
        icon: const Icon(Icons.copy, size: 16),
        label: Text(strings('canvasCopyCycle')),
      ),
    ],
  );
}
