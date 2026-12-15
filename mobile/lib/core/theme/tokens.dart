// Design tokens mirrored from the web app (web/src/design-system/tokens/*.css) so both clients look
// and move the same. Sizes, spacing, radii and motion are compile-time constants; colour is not,
// because an account can wear three appearances and three accents. A widget asks `Palette.bg`, never a
// colour, and the active palette decides what that is worth.
import 'package:material_ui/material_ui.dart';

/// One appearance: the palette an account picked. Values are the web tokens' own numbers.
class FlowPalette {
  const FlowPalette({
    required this.name,
    required this.brightness,
    required this.bg,
    required this.surface,
    required this.surfaceRaised,
    required this.surfaceMuted,
    required this.surfaceHover,
    required this.sidebarBg,
    required this.rule,
    required this.ruleSoft,
    required this.borderStrong,
    required this.text,
    required this.muted,
    required this.subtle,
    required this.inverseBg,
    required this.inverseText,
    required this.heroBg,
    required this.heroText,
    required this.heroMuted,
    required this.heroBorder,
    required this.success,
    required this.successBg,
    required this.warning,
    required this.warningBg,
    required this.danger,
    required this.dangerBg,
    required this.info,
    required this.infoBg,
    required this.accent,
    required this.accentStrong,
    required this.accentInk,
    required this.accentSoft,
    required this.accentLine,
    required this.overlay,
  });

  final String name;
  final Brightness brightness;
  final Color bg;
  final Color surface;
  final Color surfaceRaised;
  final Color surfaceMuted;
  final Color surfaceHover;
  final Color sidebarBg;
  final Color rule;
  final Color ruleSoft;
  final Color borderStrong;
  final Color text;
  final Color muted;
  final Color subtle;
  final Color inverseBg;
  final Color inverseText;
  final Color heroBg;
  final Color heroText;
  final Color heroMuted;
  final Color heroBorder;
  final Color success;
  final Color successBg;
  final Color warning;
  final Color warningBg;
  final Color danger;
  final Color dangerBg;
  final Color info;
  final Color infoBg;
  final Color accent;
  final Color accentStrong;
  final Color accentInk;
  final Color accentSoft;
  final Color accentLine;
  final Color overlay;

  bool get isDark => brightness == Brightness.dark;

  /// The same appearance wearing another accent: only the accent roles move, exactly as on the web.
  FlowPalette withAccent(FlowAccent a) => FlowPalette(
        name: name,
        brightness: brightness,
        bg: bg,
        surface: surface,
        surfaceRaised: surfaceRaised,
        surfaceMuted: surfaceMuted,
        surfaceHover: surfaceHover,
        sidebarBg: sidebarBg,
        rule: rule,
        ruleSoft: ruleSoft,
        borderStrong: borderStrong,
        text: text,
        muted: muted,
        subtle: subtle,
        inverseBg: inverseBg,
        inverseText: inverseText,
        heroBg: heroBg,
        heroText: heroText,
        heroMuted: heroMuted,
        heroBorder: heroBorder,
        success: success,
        successBg: successBg,
        warning: warning,
        warningBg: warningBg,
        danger: danger,
        dangerBg: dangerBg,
        info: info,
        infoBg: infoBg,
        accent: a.accent,
        accentStrong: a.accentStrong,
        accentInk: a.accentInk,
        accentSoft: a.accentSoft,
        accentLine: a.accentLine,
        overlay: overlay,
      );
}

/// An accent: the one colour the product uses for what is live.
class FlowAccent {
  const FlowAccent({required this.name, required this.accent, required this.accentStrong, required this.accentInk, required this.accentSoft, required this.accentLine});
  final String name;
  final Color accent;
  final Color accentStrong;
  final Color accentInk;
  final Color accentSoft;
  final Color accentLine;

  static const steel = FlowAccent(name: 'steel', accent: Color(0xFF0F514B), accentStrong: Color(0xFF0B3C37), accentInk: Color(0xFFF6FBFA), accentSoft: Color(0x1A0F514B), accentLine: Color(0x520F514B));
  static const cobalt = FlowAccent(name: 'cobalt', accent: Color(0xFF1F4AAB), accentStrong: Color(0xFF183A86), accentInk: Color(0xFFF5F8FF), accentSoft: Color(0x1A1F4AAB), accentLine: Color(0x521F4AAB));
  static const clay = FlowAccent(name: 'clay', accent: Color(0xFF963F22), accentStrong: Color(0xFF76311B), accentInk: Color(0xFFFDF4F0), accentSoft: Color(0x1A963F22), accentLine: Color(0x52963F22));

  static const steelDark = FlowAccent(name: 'steel', accent: Color(0xFF6BBAB2), accentStrong: Color(0xFFA2D3CD), accentInk: Color(0xFF06211F), accentSoft: Color(0x336BBAB2), accentLine: Color(0x666BBAB2));
  static const cobaltDark = FlowAccent(name: 'cobalt', accent: Color(0xFF7BA2EE), accentStrong: Color(0xFFADC5F6), accentInk: Color(0xFF071432), accentSoft: Color(0x337BA2EE), accentLine: Color(0x667BA2EE));
  static const clayDark = FlowAccent(name: 'clay', accent: Color(0xFFE89572), accentStrong: Color(0xFFF3BDA6), accentInk: Color(0xFF2A1008), accentSoft: Color(0x33E89572), accentLine: Color(0x66E89572));

  static FlowAccent of(String name, {required bool dark}) => switch (name) {
        'cobalt' => dark ? cobaltDark : cobalt,
        'clay' => dark ? clayDark : clay,
        _ => dark ? steelDark : steel,
      };
}

/// Paper: the default light appearance. Warm neutral canvas, drawn plates, ink text.
const _paperBase = FlowPalette(
  name: 'light',
  brightness: Brightness.light,
  bg: Color(0xFFF7F7F4),
  surface: Color(0xFFFCFCFA),
  surfaceRaised: Color(0xFFFFFFFF),
  surfaceMuted: Color(0xFFF1F1ED),
  surfaceHover: Color(0xFFE7E7E1),
  sidebarBg: Color(0xFFFCFCFA),
  rule: Color(0xFFD9D9D2),
  ruleSoft: Color(0xFFE7E7E1),
  borderStrong: Color(0xFFC6C6BD),
  text: Color(0xFF11151A),
  muted: Color(0xFF4A545D),
  subtle: Color(0xFF6B757E),
  inverseBg: Color(0xFF11151A),
  inverseText: Color(0xFFF7F7F4),
  heroBg: Color(0xFF11151A),
  heroText: Color(0xFFF7F7F4),
  heroMuted: Color(0xFF98A1A9),
  heroBorder: Color(0xFF222A30),
  success: Color(0xFF1B7F4B),
  successBg: Color(0x1A1B7F4B),
  warning: Color(0xFFB26B00),
  warningBg: Color(0x1FB26B00),
  danger: Color(0xFFB3261E),
  dangerBg: Color(0x17B3261E),
  info: Color(0xFF1E5AA8),
  infoBg: Color(0x171E5AA8),
  accent: Color(0xFF0F514B),
  accentStrong: Color(0xFF0B3C37),
  accentInk: Color(0xFFF6FBFA),
  accentSoft: Color(0x1A0F514B),
  accentLine: Color(0x520F514B),
  overlay: Color(0x70111416),
);

/// Nightshift: the dark appearance. Graphite canvas, plates one step up, one bright accent.
/// The widened measured ladder the web rail wears: canvas, muted well, sidebar, surface, hover
/// and raised each sit at least ~1.15:1 from their neighbour, where the old values sat
/// 1.00-1.07:1 apart and sidebar/muted were the identical colour. Text lifted with the
/// surfaces so every role keeps >= 4.5:1 on every surface it sits on.
const _nightBase = FlowPalette(
  name: 'dark',
  brightness: Brightness.dark,
  bg: Color(0xFF0B0E10),
  surface: Color(0xFF252F35),
  surfaceRaised: Color(0xFF313D45),
  surfaceMuted: Color(0xFF0F1316),
  surfaceHover: Color(0xFF2C383E),
  sidebarBg: Color(0xFF1B2226),
  rule: Color(0xFF3F4F58),
  ruleSoft: Color(0xFF36444C),
  borderStrong: Color(0xFF4D616D),
  text: Color(0xFFE9ECEE),
  muted: Color(0xFFB3BCC3),
  subtle: Color(0xFF9EA9B1),
  inverseBg: Color(0xFFE9ECEE),
  inverseText: Color(0xFF0B0E10),
  heroBg: Color(0xFF252F35),
  heroText: Color(0xFFEEF1F2),
  heroMuted: Color(0xFF8D979E),
  heroBorder: Color(0xFF3F4F58),
  success: Color(0xFF58C98A),
  successBg: Color(0x2458C98A),
  warning: Color(0xFFE7B052),
  warningBg: Color(0x24E7B052),
  danger: Color(0xFFFF8F84),
  dangerBg: Color(0x24FF8F84),
  info: Color(0xFF7FB0FF),
  infoBg: Color(0x247FB0FF),
  accent: Color(0xFF6BBAB2),
  accentStrong: Color(0xFFA2D3CD),
  accentInk: Color(0xFF06211F),
  accentSoft: Color(0x336BBAB2),
  accentLine: Color(0x666BBAB2),
  overlay: Color(0x99040607),
);

/// Cream: the palette an earlier review asked for, kept whole because an account may already wear it.
const _creamBase = FlowPalette(
  name: 'reference',
  brightness: Brightness.light,
  bg: Color(0xFFF4ECE2),
  surface: Color(0xFFFDF9F4),
  surfaceRaised: Color(0xFFFFFDF9),
  surfaceMuted: Color(0xFFF0E7DC),
  surfaceHover: Color(0xFFEFE5D9),
  sidebarBg: Color(0xFFF8F2EC),
  rule: Color(0xFFE4DAD0),
  ruleSoft: Color(0xFFECE3D9),
  borderStrong: Color(0xFFD3C4B6),
  text: Color(0xFF141414),
  muted: Color(0xFF6F6A63),
  subtle: Color(0xFF8B837A),
  inverseBg: Color(0xFF0E4A50),
  inverseText: Color(0xFFF8F2EC),
  heroBg: Color(0xFF0B2226),
  heroText: Color(0xFFF8F2EC),
  heroMuted: Color(0xFFA9B6B6),
  heroBorder: Color(0xFF1D3C40),
  success: Color(0xFF0E4A50),
  successBg: Color(0x1A0E4A50),
  warning: Color(0xFFB3432D),
  warningBg: Color(0x1AB3432D),
  danger: Color(0xFFA4341F),
  dangerBg: Color(0x1AA4341F),
  info: Color(0xFF0E4A50),
  infoBg: Color(0x140E4A50),
  accent: Color(0xFF0E4A50),
  accentStrong: Color(0xFF0A3A3F),
  accentInk: Color(0xFFF8F2EC),
  accentSoft: Color(0x1A0E4A50),
  accentLine: Color(0x520E4A50),
  overlay: Color(0x59141414),
);

/// The palette for an appearance and an accent. The cream palette keeps its own ink and brick, so an
/// accent does not repaint it.
FlowPalette paletteFor(String theme, String accent) {
  final base = switch (theme) {
    'dark' => _nightBase,
    'reference' => _creamBase,
    _ => _paperBase,
  };
  if (base.name == 'reference') return base;
  return base.withAccent(FlowAccent.of(accent, dark: base.isDark));
}

/// The colour roles. Read them; never assign them outside [apply].
abstract final class Palette {
  static FlowPalette _p = _paperBase;
  static FlowPalette get current => _p;
  static void apply(FlowPalette p) => _p = p;

  static Color get bg => _p.bg;
  static Color get surface => _p.surface;
  static Color get surfaceRaised => _p.surfaceRaised;
  static Color get surfaceMuted => _p.surfaceMuted;
  static Color get surfaceHover => _p.surfaceHover;
  static Color get sidebarBg => _p.sidebarBg;
  static Color get rule => _p.rule;
  static Color get ruleSoft => _p.ruleSoft;
  static Color get borderStrong => _p.borderStrong;
  static Color get text => _p.text;
  static Color get muted => _p.muted;
  static Color get subtle => _p.subtle;
  static Color get inverseBg => _p.inverseBg;
  static Color get inverseText => _p.inverseText;
  static Color get heroBg => _p.heroBg;
  static Color get heroText => _p.heroText;
  static Color get heroMuted => _p.heroMuted;
  static Color get heroBorder => _p.heroBorder;
  static Color get success => _p.success;
  static Color get successBg => _p.successBg;
  static Color get warning => _p.warning;
  static Color get warningBg => _p.warningBg;
  static Color get danger => _p.danger;
  static Color get dangerBg => _p.dangerBg;
  static Color get info => _p.info;
  static Color get infoBg => _p.infoBg;
  static Color get accent => _p.accent;
  static Color get accentStrong => _p.accentStrong;
  static Color get accentInk => _p.accentInk;
  static Color get accentSoft => _p.accentSoft;
  static Color get accentLine => _p.accentLine;
  static Color get overlay => _p.overlay;
  /// Legacy name kept for the screens written before the roles were renamed.
  static Color get border => _p.rule;

  /// Elevation is drawn, not floated: a plate's shadow is a hairline. What leaves the page gets a real one.
  static List<BoxShadow> get shadowCard => [
        BoxShadow(color: const Color(0xFF111416).withValues(alpha: _p.isDark ? 0.5 : 0.05), offset: const Offset(0, 1), blurRadius: 2),
      ];
  static List<BoxShadow> get shadowPill => [
        BoxShadow(color: const Color(0xFF111416).withValues(alpha: _p.isDark ? 0.6 : 0.14), offset: const Offset(0, 6), blurRadius: 18, spreadRadius: -8),
      ];
  static bool get isDark => _p.isDark;
}

/// Sizes, spacing, radii, type and motion: the same on every appearance, so they stay constant.
abstract final class Tk {
  /// Pure white, for lines drawn on the dark inverse surface.
  static const onInverseChart = Color(0xFFFFFFFF);
  static const white = Color(0xFFFFFFFF);
  static const transparent = Color(0x00000000);
  static Color tint(Color c, double a) => c.withValues(alpha: a);

  // radius.css
  static const rXs = 3.0, rSm = 5.0, rMd = 7.0, rLg = 11.0, rXl = 16.0;
  /// Fully rounded ends for a status dot or a count.
  static const rPill = 999.0;
  // spacing.css (4px base)
  static const s1 = 4.0, s2 = 8.0, s3 = 12.0, s4 = 16.0, s5 = 20.0, s6 = 24.0, s7 = 28.0, s8 = 32.0, s10 = 40.0, s12 = 48.0;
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
  static const t2xs = 12.0, tXs = 12.0, tSm = 13.0, tMd = 14.0, tLg = 17.0, tXl = 22.0, t2xl = 28.0, tDisplay = 30.0, tHero = 36.0;
  static const trackTight = -0.022, trackLabel = 0.09;
  // motion.css
  static const d1 = Duration(milliseconds: 90), d2 = Duration(milliseconds: 150), d3 = Duration(milliseconds: 240), d4 = Duration(milliseconds: 420);
  static const dFast = d2, dBase = d3, dSlow = d4;
  /// A loading plate breathing, not moving (web --duration-shimmer).
  static const dShimmer = Duration(milliseconds: 1600);
  static const ease = Cubic(0.2, 0, 0, 1);
  static const easeOut = Cubic(0.16, 1, 0.3, 1);
}
