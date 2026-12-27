import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/flow_accent.dart';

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
