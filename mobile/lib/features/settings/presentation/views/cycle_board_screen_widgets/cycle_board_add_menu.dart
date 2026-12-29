import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/domain/cycle_card_kinds.dart';

/// The board's add menu: one entry per card kind the web toolbar offers.
class CycleBoardAddMenu extends StatelessWidget {
  const CycleBoardAddMenu({
    super.key,
    required this.strings,
    required this.onPicked,
  });

  final Strings strings;
  final ValueChanged<String> onPicked;

  @override
  Widget build(BuildContext context) => PopupMenuButton<String>(
    tooltip: strings('canvas.add'),
    onSelected: onPicked,
    itemBuilder: (context) => [
      for (final kind in cycleCardKinds)
        PopupMenuItem(
          value: kind,
          child: Text(strings('canvas.kind.$kind')),
        ),
    ],
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        const Icon(LucideIcons.plus, size: 16),
        const SizedBox(width: Tk.s1),
        Text(strings('canvas.add')),
      ],
    ),
  );
}
