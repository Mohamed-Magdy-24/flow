part of '../onboarding_screen.dart';

extension _TourViewStateParts1Section2 on _TourViewState {
  Widget _tourViewStateBuildImplPartSection2(
    dynamic isLast,
    dynamic stepOf,
    Strings t,
  ) {
    return Row(
      children: [
        Flexible(
          child: _Glass(
            radius: Tk.rPill,
            padding: const EdgeInsets.symmetric(
              horizontal: Tk.s3,
              vertical: Tk.s1,
            ),
            child: Text(
              Strings.ltr((stepOf as String)),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: flowText(Tk.tXs, w: FontWeight.w600, color: Palette.muted),
            ),
          ),
        ),
        const Spacer(),
        if (!(isLast as bool))
          Flexible(
            child: _Glass(
              key: const ValueKey('onboarding-skip'),
              radius: Tk.rPill,
              child: TextButton(
                onPressed: widget.busy ? null : widget.onFinish,
                style: TextButton.styleFrom(
                  foregroundColor: Palette.text,
                  minimumSize: const Size(0, Tk.control),
                  padding: const EdgeInsets.symmetric(horizontal: Tk.s4),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(Tk.rPill),
                  ),
                  textStyle: flowText(Tk.tSm, w: FontWeight.w600),
                ),
                child: Text(
                  t('onboarding.skip'),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ),
          ),
      ],
    );
  }
}
