part of '../onboarding_screen.dart';

extension _TourViewStateParts1Section3 on _TourViewState {
  Widget _tourViewStateBuildImplPartSection3(
    BuildContext context,
    String Function(String) t,
    dynamic target,
  ) {
    return OutlinedButton.icon(
      onPressed: widget.busy
          ? null
          : () => context.pushNamed(FlowRoute.guideTarget.name, extra: target),
      style: OutlinedButton.styleFrom(
        foregroundColor: Palette.accentStrong,
        backgroundColor: Palette.accentSoft,
        side: BorderSide(color: Palette.accentLine),
        minimumSize: const Size(0, Tk.control),
        padding: const EdgeInsets.symmetric(horizontal: Tk.s5),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(Tk.rPill),
        ),
        textStyle: flowText(Tk.tSm, w: FontWeight.w600),
      ),
      icon: const Icon(LucideIcons.arrowUpRight, size: 16),
      label: Text(t('onboarding.open')),
    );
  }
}
