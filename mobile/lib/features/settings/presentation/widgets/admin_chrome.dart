import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// Back-arrow top bar shared by the admin screens.
PreferredSizeWidget adminBar(Strings t, BuildContext context) => FlowTopBar(
  leading: RoundIconButton(
    icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
    tooltip: t('back'),
    onPressed: () => FlowPop.safePop<Object?>(context),
  ),
);

/// Title + subtitle block shared by the admin screens.
Widget adminPageTitle(Strings t, String title, String subtitle) => Column(
  crossAxisAlignment: CrossAxisAlignment.start,
  children: [
    Text(
      title,
      style: flowText(
        Tk.tDisplay,
        w: FontWeight.w600,
        height: 1.15,
        letter: -0.68,
      ),
    ),
    const SizedBox(height: Tk.s2),
    Text(subtitle, style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
  ],
);
