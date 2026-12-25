part of '../onboarding_screen.dart';

extension _AuroraParts2 on _Aurora {
  Widget _blob({
    required Color color,
    required double alpha,
    required double size,
    double? start,
    double? end,
    double? top,
    double? bottom,
  }) => PositionedDirectional(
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
