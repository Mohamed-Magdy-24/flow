// Design tokens copied from the web app (web/src/design-system/tokens/*.css) so the app looks and moves the same.
// Every color, size, radius and spacing the app uses lives here and nowhere else.
import 'package:material_ui/material_ui.dart';

class Tk {
  // colors.css
  static const bg = Color(0xFFF5F5F6);
  static const surface = Color(0xFFFFFFFF);
  static const surfaceHover = Color(0xFFF0F0F2);
  static const border = Color(0xFFE4E4E7);
  static const borderStrong = Color(0xFFD1D1D6);
  static const text = Color(0xFF0F0F11);
  static const muted = Color(0xFF5F5F68);
  static const subtle = Color(0xFF8A8A93);
  static const inverseBg = Color(0xFF0F0F11);
  static const inverseText = Color(0xFFFAFAFA);
  /// Pure white, for lines drawn on the dark inverse surface (the home chart).
  static const onInverseChart = Color(0xFFFFFFFF);
  static const white = Color(0xFFFFFFFF);
  static const transparent = Color(0x00000000);
  static const focus = Color(0xFF18181B);
  static const success = Color(0xFF15803D);
  static const warning = Color(0xFFB45309);
  static const danger = Color(0xFFB91C1C);
  static const info = Color(0xFF1D4ED8);
  static Color tint(Color c, double a) => c.withValues(alpha: a);
  static final overlay = const Color(0xFF0F0F11).withValues(alpha: 0.4);
  // radius.css
  static const rSm = 8.0, rMd = 12.0, rLg = 20.0;

  /// Fully rounded ends for pills, badges and progress bars.
  static const rPill = 999.0;
  // spacing.css
  static const s1 = 4.0, s2 = 8.0, s3 = 12.0, s4 = 16.0, s5 = 20.0, s6 = 24.0, s8 = 32.0;
  static const control = 44.0; // phone touch target
  // typography.css (phone sizes)
  static const fontFamily = 'Manrope';
  /// The machine's own text: a wire body, a response, a field name.
  static const monoFamily = 'Mono';
  static const tMd = 15.0, tSm = 14.0, tXs = 14.0, tLg = 18.0, tXl = 24.0, tDisplay = 34.0;
  // shadows.css
  static final shadowCard = [
    BoxShadow(color: const Color(0xFF101114).withValues(alpha: 0.06), offset: const Offset(0, 1), blurRadius: 2),
    BoxShadow(color: const Color(0xFF101114).withValues(alpha: 0.08), offset: const Offset(0, 10), blurRadius: 28),
  ];
  static final shadowPill = [BoxShadow(color: const Color(0xFF101114).withValues(alpha: 0.18), offset: const Offset(2, 3), blurRadius: 10)];
  // motion.css
  static const dFast = Duration(milliseconds: 120), dBase = Duration(milliseconds: 200), dSlow = Duration(milliseconds: 320);
  static const ease = Cubic(0.2, 0, 0, 1);
}
