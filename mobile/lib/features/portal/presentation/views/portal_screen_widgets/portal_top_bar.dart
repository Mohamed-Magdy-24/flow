import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/bars_and_buttons.dart';

/// The portal page's bar: a back arrow that points the way the
/// language reads.
class PortalTopBar extends StatelessWidget implements PreferredSizeWidget {
  const PortalTopBar({super.key, required this.strings});

  final Strings strings;

  @override
  Size get preferredSize => const Size.fromHeight(56);

  @override
  Widget build(BuildContext context) => FlowTopBar(
    leading: RoundIconButton(
      icon: strings.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
      tooltip: strings('back'),
      onPressed: () => FlowPop.safePop<Object?>(context),
    ),
  );
}
