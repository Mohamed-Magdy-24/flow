import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/text_styles.dart';
import 'package:flow_mobile/core/theme/tokens.dart';

ThemeData flowTheme() {
  final dark = Palette.current.isDark;
  final base =
      ColorScheme.fromSeed(
        seedColor: Palette.accent,
        brightness: dark ? Brightness.dark : Brightness.light,
      ).copyWith(
        primary: Palette.inverseBg,
        onPrimary: Palette.inverseText,
        surface: Palette.surface,
        onSurface: Palette.text,
        error: Palette.danger,
        outline: Palette.borderStrong,
        surfaceTint: Colors.transparent,
      );
  return ThemeData(
    useMaterial3: true,
    brightness: dark ? Brightness.dark : Brightness.light,
    colorScheme: base,
    fontFamily: Tk.fontFamily,
    scaffoldBackgroundColor: Palette.bg,
    splashFactory: NoSplash.splashFactory,
    highlightColor: Palette.surfaceHover,
    textTheme: (dark ? ThemeData.dark() : ThemeData.light()).textTheme.apply(
      fontFamily: Tk.fontFamily,
      bodyColor: Palette.text,
      displayColor: Palette.text,
    ),
    dividerColor: Palette.border,
    dialogTheme: DialogThemeData(
      backgroundColor: Palette.surface,
      surfaceTintColor: Colors.transparent,
      elevation: 8,
      shadowColor: const Color(0xFF101114).withValues(alpha: 0.25),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(Tk.rLg),
        side: BorderSide(color: Palette.borderStrong),
      ),
      insetPadding: const EdgeInsets.all(Tk.s4),
      titleTextStyle: flowText(Tk.tLg, w: FontWeight.w600),
      contentTextStyle: flowText(Tk.tMd, height: 1.5),
      actionsPadding: const EdgeInsets.fromLTRB(Tk.s6, 0, Tk.s6, Tk.s6),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: ButtonStyle(
        minimumSize: const WidgetStatePropertyAll(Size(0, Tk.control)),
        padding: const WidgetStatePropertyAll(
          EdgeInsets.symmetric(horizontal: Tk.s4),
        ),
        shape: WidgetStatePropertyAll(
          RoundedRectangleBorder(borderRadius: BorderRadius.circular(Tk.rMd)),
        ),
        backgroundColor: WidgetStateProperty.resolveWith(
          (s) => s.contains(WidgetState.disabled)
              ? Tk.tint(Palette.inverseBg, 0.5)
              : Palette.inverseBg,
        ),
        foregroundColor: WidgetStatePropertyAll(Palette.inverseText),
        textStyle: WidgetStatePropertyAll(flowText(Tk.tSm, w: FontWeight.w500)),
        elevation: const WidgetStatePropertyAll(0),
        overlayColor: WidgetStatePropertyAll(Tk.tint(Colors.white, 0.12)),
        animationDuration: Tk.dBase,
      ),
    ),
    // An outlined control is the product's secondary action: same squared radius and height as the
    // filled one, drawn with the hairline instead of a fill.
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: ButtonStyle(
        minimumSize: const WidgetStatePropertyAll(Size(0, Tk.control)),
        padding: const WidgetStatePropertyAll(
          EdgeInsets.symmetric(horizontal: Tk.s4),
        ),
        shape: WidgetStatePropertyAll(
          RoundedRectangleBorder(borderRadius: BorderRadius.circular(Tk.rMd)),
        ),
        side: WidgetStatePropertyAll(BorderSide(color: Palette.borderStrong)),
        foregroundColor: WidgetStatePropertyAll(Palette.text),
        textStyle: WidgetStatePropertyAll(flowText(Tk.tSm, w: FontWeight.w500)),
        overlayColor: WidgetStatePropertyAll(Palette.surfaceHover),
        animationDuration: Tk.dBase,
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: ButtonStyle(
        minimumSize: const WidgetStatePropertyAll(Size(0, Tk.control)),
        shape: WidgetStatePropertyAll(
          RoundedRectangleBorder(borderRadius: BorderRadius.circular(Tk.rMd)),
        ),
        foregroundColor: WidgetStatePropertyAll(Palette.muted),
        textStyle: WidgetStatePropertyAll(flowText(Tk.tSm, w: FontWeight.w500)),
        overlayColor: WidgetStatePropertyAll(Palette.surfaceHover),
        animationDuration: Tk.dBase,
      ),
    ),
    snackBarTheme: SnackBarThemeData(
      backgroundColor: Palette.inverseBg,
      contentTextStyle: flowText(Tk.tSm, color: Palette.inverseText),
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(Tk.rMd),
      ),
    ),
    progressIndicatorTheme: ProgressIndicatorThemeData(
      color: Palette.inverseBg,
    ),
  );
}
