part of '../onboarding_screen.dart';

extension _HeroParts2 on _Hero {
  Widget _chip(
    BuildContext context,
    (String, IconData) chip, {
    required double phase,
    double? start,
    double? end,
    double? top,
    double? bottom,
    IconData? icon,
  }) => PositionedDirectional(
    start: start,
    end: end,
    top: top,
    bottom: bottom,
    child: AnimatedBuilder(
      animation: drift,
      builder: (context, child) {
        final bob = math.sin((drift.value + phase) * math.pi) * 5;
        return Transform.translate(offset: Offset(0, -bob), child: child);
      },
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: size * 0.52),
        child: _Glass(
          key: ValueKey('onboarding-chip-${chip.$1}'),
          radius: Tk.rPill,
          padding: const EdgeInsets.symmetric(
            horizontal: Tk.s3,
            vertical: Tk.s2,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon ?? chip.$2, size: 15, color: Palette.accentStrong),
              const SizedBox(width: Tk.s2),
              Flexible(
                child: Text(
                  t(chip.$1),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: flowText(
                    Tk.tXs,
                    w: FontWeight.w700,
                    color: Palette.text,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}
