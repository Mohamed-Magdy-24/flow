import 'package:material_ui/material_ui.dart';

abstract final class Tk {
  /// Pure white, for lines drawn on the dark inverse surface.
  static const onInverseChart = Color(0xFFFFFFFF);
  static const white = Color(0xFFFFFFFF);

  /// A signature is ink on paper whatever the appearance: what the server
  /// stores must read the same on every surface, so these never follow the
  /// palette.
  static const signaturePaper = Color(0xFFFFFFFF);
  static const signatureInk = Color(0xFF111111);
  static const transparent = Color(0x00000000);
  static Color tint(Color c, double a) => c.withValues(alpha: a);

  // radius.css
  static const rXs = 3.0, rSm = 5.0, rMd = 7.0, rLg = 11.0, rXl = 16.0;

  /// Fully rounded ends for a status dot or a count.
  static const rPill = 999.0;
  // spacing.css (4px base)
  static const s1 = 4.0,
      s2 = 8.0,
      s3 = 12.0,
      s4 = 16.0,
      s5 = 20.0,
      s6 = 24.0,
      s7 = 28.0,
      s8 = 32.0,
      s10 = 40.0,
      s12 = 48.0;
  static const control = 44.0; // phone touch target
  // Responsive frame (mirrors the web fluid tokens): a compact phone, a medium foldable /
  // portrait tablet, and an expanded landscape tablet where a list stops stretching and
  // centres at a readable measure instead of running edge to edge.
  static const bpMedium = 600.0, bpExpanded = 840.0;
  static const contentMax = 880.0;
  static const drawerWidth = 288.0;
  // typography.css (phone steps)
  static const fontFamily = 'Manrope';

  /// The machine's own text: a wire body, a response, a field name.
  static const monoFamily = 'Mono';
  static const t2xs = 12.0,
      tXs = 12.0,
      tSm = 13.0,
      tMd = 14.0,
      tLg = 17.0,
      tXl = 22.0,
      t2xl = 28.0,
      tDisplay = 30.0,
      tHero = 36.0;
  static const trackTight = -0.022, trackLabel = 0.09;
  // motion.css
  static const d1 = Duration(milliseconds: 90),
      d2 = Duration(milliseconds: 150),
      d3 = Duration(milliseconds: 240),
      d4 = Duration(milliseconds: 420);
  static const dFast = d2, dBase = d3, dSlow = d4;

  /// A loading plate breathing, not moving (web --duration-shimmer).
  static const dShimmer = Duration(milliseconds: 1600);
  static const ease = Cubic(0.2, 0, 0, 1);
  static const easeOut = Cubic(0.16, 1, 0.3, 1);

  /// A live arrival overshoots a touch and settles (web --ease-spring).
  static const easeSpring = Cubic(0.34, 1.56, 0.64, 1);

  // Micro-interactions (#33), mirroring motion.css.
  static const pressScale = 0.97;
  static const badgePopScale = 0.6;
}
