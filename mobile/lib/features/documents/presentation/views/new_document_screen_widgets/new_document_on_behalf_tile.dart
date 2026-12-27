import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';

/// Raising the paper for someone else, when the account may.
class NewDocumentOnBehalfTile extends StatelessWidget {
  const NewDocumentOnBehalfTile({
    super.key,
    required this.selected,
    required this.t,
    required this.onPick,
  });

  final bool selected;
  final Strings t;
  final VoidCallback onPick;

  @override
  Widget build(BuildContext context) => FlowCard(
    padding: const EdgeInsets.symmetric(horizontal: Tk.s4),
    child: ActionTile(
      icon: LucideIcons.userPlus,
      label: selected ? '${t('g.onBehalf')} ✓' : t('g.onBehalf'),
      onTap: onPick,
    ),
  );
}
