import 'dart:ui' show ImageFilter;

import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/theme.dart';

/// Frosted glass over the aurora: blur, a translucent surface role, a
/// hairline edge and a soft sheen from the top. Used for the card, the
/// chips, the skip corner and the dots pill so they read as one material.
class OnboardingGlass extends StatelessWidget {
  const OnboardingGlass({
    super.key,
    required this.child,
    required this.radius,
    this.padding = EdgeInsets.zero,
  });
  final Widget child;
  final double radius;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    final shape = BorderRadius.circular(radius);
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: shape,
        boxShadow: Palette.shadowPill,
      ),
      child: ClipRRect(
        borderRadius: shape,
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
          child: DecoratedBox(
            decoration: BoxDecoration(
              borderRadius: shape,
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  Palette.surfaceRaised.withValues(
                    alpha: Palette.isDark ? 0.86 : 0.90,
                  ),
                  Palette.surface.withValues(
                    alpha: Palette.isDark ? 0.90 : 0.94,
                  ),
                ],
              ),
              border: Border.all(
                color: Palette.isDark
                    ? Palette.surfaceRaised.withValues(alpha: 0.55)
                    : Palette.rule.withValues(alpha: 0.7),
              ),
            ),
            child: Padding(padding: padding, child: child),
          ),
        ),
      ),
    );
  }
}
