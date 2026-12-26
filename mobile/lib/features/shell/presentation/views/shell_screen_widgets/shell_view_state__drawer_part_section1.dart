part of '../shell_screen.dart';

extension _ShellViewStateParts4Section1 on _ShellViewState {
  Widget _shellViewStateDrawerPartSection1(
    bool active,
    dynamic badge,
    BuildContext context,
    dynamic icon,
    dynamic label,
    dynamic onTap,
  ) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: () {
        context.safePop<Object?>();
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
            Icon((icon as IconData?), size: 18, color: active ? Palette.text : Palette.muted),
            const SizedBox(width: Tk.s3),
            Expanded(
              child: Text(
                (label as String),
                style: flowText(
                  Tk.tSm,
                  w: active ? FontWeight.w600 : FontWeight.w500,
                  color: active ? Palette.text : Palette.muted,
                ),
              ),
            ),
            if (badge != null && (badge as num) > 0) CountBadge((badge as int)),
          ],
        ),
      ),
    );
  }
}
