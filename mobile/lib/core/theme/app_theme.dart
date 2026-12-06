import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/text_styles.dart';
import 'package:flow_mobile/core/theme/tokens.dart';

ThemeData flowTheme() {
  final base = ColorScheme.fromSeed(seedColor: Tk.inverseBg, brightness: Brightness.light).copyWith(
    primary: Tk.inverseBg,
    onPrimary: Tk.inverseText,
    surface: Tk.surface,
    onSurface: Tk.text,
    error: Tk.danger,
    outline: Tk.borderStrong,
    surfaceTint: Colors.transparent,
  );
  return ThemeData(
    useMaterial3: true,
    brightness: Brightness.light,
    colorScheme: base,
    fontFamily: Tk.fontFamily,
    scaffoldBackgroundColor: Tk.bg,
    splashFactory: NoSplash.splashFactory,
    highlightColor: Tk.surfaceHover,
    textTheme: ThemeData.light().textTheme.apply(fontFamily: Tk.fontFamily, bodyColor: Tk.text, displayColor: Tk.text),
    dividerColor: Tk.border,
    dialogTheme: DialogThemeData(
      backgroundColor: Tk.surface,
      surfaceTintColor: Colors.transparent,
      elevation: 8,
      shadowColor: const Color(0xFF101114).withValues(alpha: 0.25),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Tk.rLg), side: const BorderSide(color: Tk.borderStrong)),
      insetPadding: const EdgeInsets.all(Tk.s4),
      titleTextStyle: flowText(Tk.tLg, w: FontWeight.w600),
      contentTextStyle: flowText(Tk.tMd, height: 1.5),
      actionsPadding: const EdgeInsets.fromLTRB(Tk.s6, 0, Tk.s6, Tk.s6),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: ButtonStyle(
        minimumSize: const WidgetStatePropertyAll(Size(0, Tk.control)),
        padding: const WidgetStatePropertyAll(EdgeInsets.symmetric(horizontal: Tk.s4)),
        shape: WidgetStatePropertyAll(RoundedRectangleBorder(borderRadius: BorderRadius.circular(Tk.rMd))),
        backgroundColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.disabled) ? Tk.tint(Tk.inverseBg, 0.5) : Tk.inverseBg),
        foregroundColor: const WidgetStatePropertyAll(Tk.inverseText),
        textStyle: WidgetStatePropertyAll(flowText(Tk.tSm, w: FontWeight.w500)),
        elevation: const WidgetStatePropertyAll(0),
        overlayColor: WidgetStatePropertyAll(Tk.tint(Colors.white, 0.12)),
        animationDuration: Tk.dBase,
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: ButtonStyle(
        minimumSize: const WidgetStatePropertyAll(Size(0, Tk.control)),
        shape: WidgetStatePropertyAll(RoundedRectangleBorder(borderRadius: BorderRadius.circular(Tk.rMd))),
        foregroundColor: const WidgetStatePropertyAll(Tk.muted),
        textStyle: WidgetStatePropertyAll(flowText(Tk.tSm, w: FontWeight.w500)),
        overlayColor: const WidgetStatePropertyAll(Tk.surfaceHover),
        animationDuration: Tk.dBase,
      ),
    ),
    snackBarTheme: SnackBarThemeData(
      backgroundColor: Tk.inverseBg,
      contentTextStyle: flowText(Tk.tSm, color: Tk.inverseText),
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Tk.rMd)),
    ),
    progressIndicatorTheme: const ProgressIndicatorThemeData(color: Tk.inverseBg),
  );
}
