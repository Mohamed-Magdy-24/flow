import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// The approve action, when the server allows it.
class DocumentApproveButton extends StatelessWidget {
  const DocumentApproveButton({
    super.key,
    required this.t,
    required this.onApprove,
  });

  final Strings t;
  final VoidCallback onApprove;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s4),
    child: DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(Tk.rMd),
        boxShadow: Palette.shadowPill,
      ),
      child: FilledButton.icon(
        onPressed: onApprove,
        icon: const Icon(LucideIcons.check, size: 16),
        label: Text(t('approve')),
      ),
    ),
  );
}
