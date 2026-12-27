import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/flow_palette.dart';
import 'package:flow_mobile/core/theme/palette_bases.dart';

/// The colour roles. Read them; never assign them outside [Palette.apply].
abstract final class Palette {
  static FlowPalette _p = paperPaletteBase;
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
    BoxShadow(
      color: const Color(0xFF111416).withValues(alpha: _p.isDark ? 0.5 : 0.05),
      offset: const Offset(0, 1),
      blurRadius: 2,
    ),
  ];
  static List<BoxShadow> get shadowPill => [
    BoxShadow(
      color: const Color(0xFF111416).withValues(alpha: _p.isDark ? 0.6 : 0.14),
      offset: const Offset(0, 6),
      blurRadius: 18,
      spreadRadius: -8,
    ),
  ];
  static bool get isDark => _p.isDark;
}

/// Sizes, spacing, radii, type and motion: the same on every appearance, so they stay constant.
