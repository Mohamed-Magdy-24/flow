part of '../onboarding_screen.dart';

extension _AuroraParts1 on _Aurora {
  Widget _buildImpl(BuildContext context) {
    final dark = Palette.isDark;
    return AnimatedBuilder(
      animation: drift,
      builder: (context, _) {
        final v = Curves.easeInOut.transform(drift.value);
        final sway = (v - 0.5) * 48;
        return Stack(
          fit: StackFit.expand,
          children: [
            DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: AlignmentDirectional.topStart,
                  end: AlignmentDirectional.bottomEnd,
                  colors: [
                    Color.alphaBlend(Palette.accentSoft, Palette.bg),
                    Palette.bg,
                    Color.alphaBlend(Palette.infoBg, Palette.bg),
                  ],
                  stops: const [0, 0.55, 1],
                ),
              ),
            ),
            _blob(
              color: Palette.accent,
              alpha: dark ? 0.30 : 0.24,
              size: 420,
              start: -140 + sway,
              top: -160 - sway / 2,
            ),
            _blob(
              color: Palette.info,
              alpha: dark ? 0.26 : 0.20,
              size: 460,
              end: -180 - sway,
              top: 120 + sway / 2,
            ),
            _blob(
              color: Palette.success,
              alpha: dark ? 0.22 : 0.16,
              size: 400,
              start: -120 - sway / 2,
              bottom: -180 + sway / 2,
            ),
          ],
        );
      },
    );
  }
}
