part of '../onboarding_screen.dart';

extension _TourViewStateParts1Section1 on _TourViewState {
  Widget _tourViewStateBuildImplPartSection1(
    dynamic isLast,
    dynamic rtl,
    Strings t,
  ) {
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(Tk.rPill),
        boxShadow: [
          BoxShadow(
            color: Palette.accent.withValues(
              alpha: Palette.isDark ? 0.35 : 0.28,
            ),
            offset: const Offset(0, 10),
            blurRadius: 24,
            spreadRadius: -8,
          ),
        ],
      ),
      child: FilledButton(
        key: const ValueKey('onboarding-next'),
        onPressed: widget.busy
            ? null
            : ((isLast as bool) ? widget.onFinish : widget.onNext),
        style: FilledButton.styleFrom(
          backgroundColor: Palette.accent,
          foregroundColor: Palette.accentInk,
          disabledBackgroundColor: Palette.accent.withValues(alpha: 0.55),
          disabledForegroundColor: Palette.accentInk,
          minimumSize: const Size.fromHeight(56),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(Tk.rPill),
          ),
          textStyle: flowText(Tk.tLg, w: FontWeight.w700),
          elevation: 0,
        ),
        // Label first, arrow at the reading end:
        // right in English, left in Arabic.
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(t((isLast as bool) ? 'onboarding.finish' : 'onboarding.next')),
            const SizedBox(width: Tk.s2),
            if (widget.busy)
              FlowLoading(
                size: 20,
                ink: Palette.accentInk,
                accent: Palette.accentInk,
              )
            else
              Icon(
                isLast
                    ? LucideIcons.check
                    : (rtl as bool)
                    ? LucideIcons.arrowLeft
                    : LucideIcons.arrowRight,
                size: 20,
              ),
          ],
        ),
      ),
    );
  }
}
