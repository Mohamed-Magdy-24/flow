import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/tokens.dart';

TextStyle flowText(double size, {FontWeight w = FontWeight.w400, Color color = Tk.text, double? height, double? letter}) =>
    TextStyle(fontFamily: Tk.fontFamily, fontSize: size, fontWeight: w, color: color, height: height, letterSpacing: letter, fontVariations: [FontVariation('wght', w.value.toDouble())]);
