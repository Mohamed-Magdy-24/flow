import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/tokens.dart';

TextStyle flowText(
  double size, {
  FontWeight w = FontWeight.w400,
  Color? color,
  double? height,
  double? letter,
}) => TextStyle(
  fontFamily: Tk.fontFamily,
  fontSize: size,
  fontWeight: w,
  color: color ?? Palette.text,
  height: height,
  letterSpacing: letter,
  fontVariations: [FontVariation('wght', w.value.toDouble())],
);

/// Machine text: the body a step sent, the answer it got back, the name of a field a rule left out.
/// Monospace so a JSON line reads as JSON and two rows can be compared by eye; it is Latin, and
/// Arabic inside it falls back to the app's own face.
TextStyle flowMono(double size, {Color? color, double? height}) => TextStyle(
  fontFamily: Tk.monoFamily,
  fontSize: size,
  color: color ?? Palette.text,
  height: height,
);
