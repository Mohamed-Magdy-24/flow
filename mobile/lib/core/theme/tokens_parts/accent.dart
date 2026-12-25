part of '../tokens.dart';

class FlowAccent {
  const FlowAccent({
    required this.name,
    required this.accent,
    required this.accentStrong,
    required this.accentInk,
    required this.accentSoft,
    required this.accentLine,
  });
  final String name;
  final Color accent;
  final Color accentStrong;
  final Color accentInk;
  final Color accentSoft;
  final Color accentLine;

  static const steel = FlowAccent(
    name: 'steel',
    accent: Color(0xFF0F514B),
    accentStrong: Color(0xFF0B3C37),
    accentInk: Color(0xFFF6FBFA),
    accentSoft: Color(0x1A0F514B),
    accentLine: Color(0x520F514B),
  );
  static const cobalt = FlowAccent(
    name: 'cobalt',
    accent: Color(0xFF1F4AAB),
    accentStrong: Color(0xFF183A86),
    accentInk: Color(0xFFF5F8FF),
    accentSoft: Color(0x1A1F4AAB),
    accentLine: Color(0x521F4AAB),
  );
  static const clay = FlowAccent(
    name: 'clay',
    accent: Color(0xFF963F22),
    accentStrong: Color(0xFF76311B),
    accentInk: Color(0xFFFDF4F0),
    accentSoft: Color(0x1A963F22),
    accentLine: Color(0x52963F22),
  );

  static const steelDark = FlowAccent(
    name: 'steel',
    accent: Color(0xFF6BBAB2),
    accentStrong: Color(0xFFA2D3CD),
    accentInk: Color(0xFF06211F),
    accentSoft: Color(0x336BBAB2),
    accentLine: Color(0x666BBAB2),
  );
  static const cobaltDark = FlowAccent(
    name: 'cobalt',
    accent: Color(0xFF7BA2EE),
    accentStrong: Color(0xFFADC5F6),
    accentInk: Color(0xFF071432),
    accentSoft: Color(0x337BA2EE),
    accentLine: Color(0x667BA2EE),
  );
  static const clayDark = FlowAccent(
    name: 'clay',
    accent: Color(0xFFE89572),
    accentStrong: Color(0xFFF3BDA6),
    accentInk: Color(0xFF2A1008),
    accentSoft: Color(0x33E89572),
    accentLine: Color(0x66E89572),
  );

  static FlowAccent of(String name, {required bool dark}) => switch (name) {
    'cobalt' => dark ? cobaltDark : cobalt,
    'clay' => dark ? clayDark : clay,
    _ => dark ? steelDark : steel,
  };
}

/// Paper: the default light appearance. Warm neutral canvas, drawn plates, ink text.
