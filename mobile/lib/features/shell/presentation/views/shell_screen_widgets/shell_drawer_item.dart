import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/shell/presentation/widgets/shell_widgets_widgets/count_badge.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// One drawer row. Tapping it closes the drawer first, then acts, so a
/// pushed screen never opens under an open drawer.
class ShellDrawerItem extends StatelessWidget {
  const ShellDrawerItem({
    super.key,
    required this.icon,
    required this.label,
    required this.active,
    required this.onTap,
    this.badge,
  });

  final IconData icon;
  final String label;
  final bool active;
  final VoidCallback onTap;
  final int? badge;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s1),
    child: Semantics(
      button: true,
      selected: active,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: () {
          FlowPop.safePop<Object?>(context);
          onTap();
        },
        child: Container(
          constraints: const BoxConstraints(minHeight: Tk.control),
          padding: const EdgeInsets.symmetric(horizontal: Tk.s3),
          decoration: BoxDecoration(
            color: active ? Palette.surfaceHover : null,
            borderRadius: BorderRadius.circular(Tk.rMd),
          ),
          child: Row(
            children: [
              Icon(
                icon,
                size: 18,
                color: active ? Palette.text : Palette.muted,
              ),
              const SizedBox(width: Tk.s3),
              Expanded(
                child: Text(
                  label,
                  style: flowText(
                    Tk.tSm,
                    w: active ? FontWeight.w600 : FontWeight.w500,
                    color: active ? Palette.text : Palette.muted,
                  ),
                ),
              ),
              if (badge != null && badge! > 0) CountBadge(badge!),
            ],
          ),
        ),
      ),
    ),
  );
}

/// The quiet heading above a group of drawer rows.
class ShellDrawerGroupLabel extends StatelessWidget {
  const ShellDrawerGroupLabel({super.key, required this.label});

  final String label;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(Tk.s3, Tk.s4, Tk.s3, Tk.s2),
    child: Text(
      label,
      style: flowText(Tk.tXs, w: FontWeight.w600, color: Palette.subtle),
    ),
  );
}

/// The logo and the app name at the top of the drawer.
class ShellDrawerHeader extends StatelessWidget {
  const ShellDrawerHeader({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      const FlowLogo(size: 36),
      const SizedBox(width: Tk.s3),
      Expanded(
        child: Text(
          strings('appName'),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: flowText(Tk.tLg, w: FontWeight.w600),
        ),
      ),
    ],
  );
}

/// Who is signed in, their roles, and the way out.
class ShellDrawerUserBox extends StatelessWidget {
  const ShellDrawerUserBox({
    super.key,
    required this.name,
    required this.roles,
    required this.strings,
    required this.onLogout,
  });

  final String name;
  final String roles;
  final Strings strings;
  final VoidCallback onLogout;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              name,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: flowText(Tk.tSm, w: FontWeight.w600),
            ),
            if (roles.isNotEmpty)
              Text(
                roles,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: flowText(Tk.tXs, color: Palette.muted),
              ),
          ],
        ),
      ),
      const SizedBox(width: Tk.s2),
      RoundIconButton(
        icon: LucideIcons.logOut,
        tooltip: strings('signOut'),
        onPressed: onLogout,
      ),
    ],
  );
}
