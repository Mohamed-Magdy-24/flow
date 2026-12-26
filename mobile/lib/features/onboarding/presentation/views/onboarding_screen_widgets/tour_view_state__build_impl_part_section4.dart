part of '../onboarding_screen.dart';

extension _TourViewStateParts1Section4 on _TourViewState {
  Widget _tourViewStateBuildImplPartSection4(
    BuildContext context,
    dynamic current,
    dynamic hero,
    dynamic step,
    Strings t,
    dynamic target,
  ) {
    return Expanded(
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(vertical: Tk.s4),
          child: _Glass(
            key: const ValueKey('onboarding-glass-card'),
            radius: 28,
            padding: const EdgeInsets.fromLTRB(Tk.s6, Tk.s5, Tk.s6, Tk.s6),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                _Hero(
                  size: (hero as double),
                  drift: _drift,
                  step: (step as int),
                  stepIcon: _stepIcon((current.id as String)),
                  t: t,
                ),
                const SizedBox(height: Tk.s4),
                PageIn(
                  key: ValueKey(current.id),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        t((current.titleKey as String)),
                        textAlign: TextAlign.center,
                        style: flowText(
                          context.isCompact ? Tk.t2xl : Tk.tHero,
                          w: FontWeight.w700,
                          height: 1.2,
                        ),
                      ),
                      const SizedBox(height: Tk.s3),
                      ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 440),
                        child: Text(
                          t((current.bodyKey as String)),
                          textAlign: TextAlign.center,
                          style: flowText(
                            Tk.tMd,
                            color: Palette.muted,
                            height: 1.65,
                          ),
                        ),
                      ),
                      if (target != null) ...[
                        const SizedBox(height: Tk.s5),
                        _tourViewStateBuildImplPartSection3(context, t, target),
                      ],
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
