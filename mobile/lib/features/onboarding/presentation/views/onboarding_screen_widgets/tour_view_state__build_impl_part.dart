part of '../onboarding_screen.dart';

extension _TourViewStateParts1 on _TourViewState {
  Widget _buildImpl(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final step = widget.step;
    final current = widget.steps[step];
    final isLast = step == widget.steps.length - 1;
    final target = guideTargetScreen(current.target, widget.me);
    final rtl = Directionality.of(context) == TextDirection.rtl;
    final stepOf = t('onboarding.stepOf')
        .replaceAll('{step}', '${step + 1}')
        .replaceAll('{total}', '${widget.steps.length}');

    return Scaffold(
      body: Stack(
        key: const ValueKey('onboarding-aurora'),
        fit: StackFit.expand,
        children: [
          _Aurora(drift: _drift),
          SafeArea(
            child: LayoutBuilder(
              builder: (context, box) {
                final pad = context.pagePad;
                final contentWidth = math.min(box.maxWidth, 560.0 + pad * 2);
                // The hero grows with the room it has and gives way first
                // on a short screen, never past the mark's own cap of 40%
                // of the shortest side, so the chips hug the document.
                final hero = math
                    .min(
                      math.min(contentWidth * 0.62, box.maxHeight * 0.32),
                      MediaQuery.sizeOf(context).shortestSide * 0.4,
                    )
                    .clamp(112.0, 252.0);
                return Center(
                  child: SizedBox(
                    width: contentWidth,
                    child: Padding(
                      padding: EdgeInsets.fromLTRB(pad, Tk.s3, pad, Tk.s5),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          // No second logo: the one Flow mark is the
                          // animated document in the card below.
                          _tourViewStateBuildImplPartSection2(
                            isLast,
                            stepOf,
                            t,
                          ),
                          _tourViewStateBuildImplPartSection4(
                            context,
                            current,
                            hero,
                            step,
                            t,
                            target,
                          ),
                          const SizedBox(height: Tk.s4),
                          Center(
                            child: Semantics(
                              container: true,
                              label: stepOf,
                              child: ExcludeSemantics(
                                child: _Glass(
                                  key: const ValueKey('onboarding-dots'),
                                  radius: Tk.rPill,
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: Tk.s3,
                                    vertical: Tk.s2,
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      for (
                                        var i = 0;
                                        i < widget.steps.length;
                                        i++
                                      ) ...[
                                        if (i > 0) const SizedBox(width: Tk.s2),
                                        AnimatedContainer(
                                          duration: Tk.dSlow,
                                          curve: Tk.easeOut,
                                          width: i == step ? 26 : 8,
                                          height: 8,
                                          decoration: BoxDecoration(
                                            color: i == step
                                                ? Palette.accent
                                                : Palette.muted.withValues(
                                                    alpha: 0.45,
                                                  ),
                                            borderRadius: BorderRadius.circular(
                                              Tk.rPill,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(height: Tk.s4),
                          _tourViewStateBuildImplPartSection1(isLast, rtl, t),
                          // Back keeps its place reserved so Next never jumps
                          // between the first step and the rest.
                          SizedBox(
                            height: Tk.control,
                            child: step == 0
                                ? null
                                : Center(
                                    child: TextButton(
                                      onPressed: widget.busy
                                          ? null
                                          : widget.onBack,
                                      style: TextButton.styleFrom(
                                        foregroundColor: Palette.text,
                                        minimumSize: const Size(0, Tk.control),
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(
                                            Tk.rPill,
                                          ),
                                        ),
                                        textStyle: flowText(
                                          Tk.tSm,
                                          w: FontWeight.w600,
                                        ),
                                      ),
                                      child: Text(t('onboarding.back')),
                                    ),
                                  ),
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
