import 'package:flow_mobile/core/theme/theme.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// The bell marks that something is unread; it does not print a number.
/// The count belongs on the screen it opens and beside the word
/// "Notifications" in the drawer, where nothing else on the bar is also
/// a count - a badge reading 48 next to a line reading "1 waiting for
/// your action" reads as one wrong number, not two different ones.
class ShellBell extends StatelessWidget {
  const ShellBell({
    super.key,
    required this.count,
    required this.tooltip,
    required this.onPressed,
  });

  final int count;
  final String tooltip;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => Stack(
    clipBehavior: Clip.none,
    children: [
      Semantics(
        label: count > 0 ? '$tooltip ($count)' : tooltip,
        child: RoundIconButton(
          icon: LucideIcons.bell,
          tooltip: tooltip,
          onPressed: onPressed,
        ),
      ),
      if (count > 0)
        PositionedDirectional(
          top: 6,
          end: 6,
          // A new arrival pops the dot once and it rests; the count
          // itself is in the semantics label above.
          child: BadgePop(
            count: count,
            child: Container(
              width: 7,
              height: 7,
              decoration: BoxDecoration(
                color: Palette.accent,
                shape: BoxShape.circle,
                border: Border.all(color: Palette.bg, width: 1.5),
              ),
            ),
          ),
        ),
    ],
  );
}
