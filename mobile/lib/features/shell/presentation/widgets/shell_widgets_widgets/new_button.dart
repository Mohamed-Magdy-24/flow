import 'package:flow_mobile/core/theme/theme.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// Filled round "+" for creating a document, shown only to accounts the
/// server lets create one.
class NewButton extends StatelessWidget {
  const NewButton({super.key, required this.tooltip, required this.onPressed});

  final String tooltip;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => Tooltip(
    message: tooltip,
    child: GestureDetector(
      onTap: onPressed,
      // The one filled control on the bar: the action the screen exists
      // for, in the accent.
      child: Container(
        width: Tk.control,
        height: Tk.control,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: Palette.accent,
        ),
        child: Icon(LucideIcons.plus, size: 20, color: Palette.accentInk),
      ),
    ),
  );
}
