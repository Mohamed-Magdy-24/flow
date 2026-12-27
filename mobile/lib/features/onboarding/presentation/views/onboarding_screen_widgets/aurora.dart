import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/theme.dart';

/// The aurora: a role-only gradient wash with three soft colour fields
/// drifting slowly behind the glass. Alpha is stronger on the dark
/// appearance, where the same roles sit on a near-black canvas.
class OnboardingAurora extends StatelessWidget {
  const OnboardingAurora({super.key, required this.drift});
  final Animation<double> drift;

  @override
  Widget build(BuildContext context) {
    final dark = Palette.isDark;
    return AnimatedBuilder(
      animation: drift,
      builder: (context, _) {
        final v = Curves.easeInOut.transform(drift.value);
        final sway = (v - 0.5) * 48;
        return Stack(
          fit: StackFit.expand,
          children: [
            const AuroraWash(),
            AuroraBlob(
              color: Palette.accent,
              alpha: dark ? 0.30 : 0.24,
              size: 420,
              start: -140 + sway,
              top: -160 - sway / 2,
            ),
            AuroraBlob(
              color: Palette.info,
              alpha: dark ? 0.26 : 0.20,
              size: 460,
              end: -180 - sway,
              top: 120 + sway / 2,
            ),
            AuroraBlob(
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

/// The gradient wash under the drifting colour fields.
class AuroraWash extends StatelessWidget {
  const AuroraWash({super.key});

  @override
  Widget build(BuildContext context) => DecoratedBox(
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
  );
}

/// One soft colour field of the aurora.
class AuroraBlob extends StatelessWidget {
  const AuroraBlob({
    super.key,
    required this.color,
    required this.alpha,
    required this.size,
    this.start,
    this.end,
    this.top,
    this.bottom,
  });

  final Color color;
  final double alpha;
  final double size;
  final double? start;
  final double? end;
  final double? top;
  final double? bottom;

  @override
  Widget build(BuildContext context) => PositionedDirectional(
    start: start,
    end: end,
    top: top,
    bottom: bottom,
    child: IgnorePointer(
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          gradient: RadialGradient(
            colors: [
              color.withValues(alpha: alpha),
              color.withValues(alpha: 0),
            ],
            stops: const [0, 1],
          ),
        ),
      ),
    ),
  );
}
