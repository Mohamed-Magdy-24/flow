import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/micro_interactions.dart';
import 'package:flow_mobile/core/theme/text_styles.dart';
import 'package:flow_mobile/core/theme/tokens.dart';

/// Pages swap instantly like the web router; the content animates in with [PageIn].
Route<T> flowRoute<T>(WidgetBuilder builder) => PageRouteBuilder<T>(
  pageBuilder: (c, _, _) => builder(c),
  transitionDuration: Duration.zero,
  reverseTransitionDuration: Duration.zero,
);

/// Bordered round icon button like `.topbar .btn--icon.btn--ghost`.
class RoundIconButton extends StatelessWidget {
  const RoundIconButton({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.onPressed,
  });
  final IconData icon;
  final String tooltip;
  final VoidCallback onPressed;
  @override
  Widget build(BuildContext context) => Tooltip(
    message: tooltip,
    child: PressFeedback(
      onTap: onPressed,
      child: Container(
        width: Tk.control,
        height: Tk.control,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(color: Palette.border),
        ),
        child: Icon(icon, size: 18, color: Palette.muted),
      ),
    ),
  );
}

/// Sticky top bar: logo, title, language and sign-out (the web sidebar's phone counterpart).
class FlowTopBar extends StatelessWidget implements PreferredSizeWidget {
  const FlowTopBar({super.key, this.leading, this.actions = const []});
  final Widget? leading;
  final List<Widget> actions;
  @override
  Size get preferredSize => const Size.fromHeight(60);
  @override
  Widget build(BuildContext context) => Container(
    decoration: BoxDecoration(
      color: Tk.tint(Palette.bg, 0.88),
      border: Border(bottom: BorderSide(color: Palette.border)),
    ),
    child: SafeArea(
      bottom: false,
      child: SizedBox(
        height: 60,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: Tk.s4),
          child: Row(
            children: [
              ?leading,
              const Spacer(),
              for (final a in actions) ...[const SizedBox(width: Tk.s2), a],
            ],
          ),
        ),
      ),
    ),
  );
}

/// Language switch: bordered pill with the target language name, as on the web topbar.
class LangPill extends StatelessWidget {
  const LangPill({super.key, required this.label, required this.onPressed});
  final String label;
  final VoidCallback onPressed;
  @override
  Widget build(BuildContext context) => PressFeedback(
    onTap: onPressed,
    child: Container(
      height: Tk.control,
      padding: const EdgeInsets.symmetric(horizontal: Tk.s4),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(Tk.rPill),
        border: Border.all(color: Palette.border),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(LucideIcons.languages, size: 16, color: Palette.muted),
          const SizedBox(width: Tk.s2),
          Text(
            label,
            style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
          ),
        ],
      ),
    ),
  );
}
