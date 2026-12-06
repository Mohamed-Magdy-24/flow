// Design tokens copied from the web app (web/src/design-system/tokens/*.css) so the app looks and moves the same.
import 'package:lucide_icons_flutter/lucide_icons.dart';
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
  // spacing.css
  static const s1 = 4.0, s2 = 8.0, s3 = 12.0, s4 = 16.0, s5 = 20.0, s6 = 24.0, s8 = 32.0;
  static const control = 44.0; // phone touch target
  // typography.css (phone sizes)
  static const fontFamily = 'Manrope';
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

TextStyle flowText(double size, {FontWeight w = FontWeight.w400, Color color = Tk.text, double? height, double? letter}) =>
    TextStyle(fontFamily: Tk.fontFamily, fontSize: size, fontWeight: w, color: color, height: height, letterSpacing: letter, fontVariations: [FontVariation('wght', w.value.toDouble())]);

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

/// The Flow logo from web/public/favicon.svg, drawn natively (white tile, chat bubble, star).
class FlowLogo extends StatelessWidget {
  const FlowLogo({super.key, this.size = 56});
  final double size;
  @override
  Widget build(BuildContext context) => SizedBox(width: size, height: size, child: CustomPaint(painter: _LogoPainter()));
}

class _LogoPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final k = size.width / 128;
    canvas.scale(k);
    final tile = RRect.fromRectAndRadius(const Rect.fromLTWH(4, 4, 120, 120), const Radius.circular(30));
    canvas.drawRRect(tile, Paint()..color = Colors.white);
    canvas.drawRRect(tile, Paint()..color = const Color(0x24000000)..style = PaintingStyle.stroke..strokeWidth = 2);
    const ink = Color(0xFF101013);
    canvas.drawRRect(RRect.fromRectAndRadius(const Rect.fromLTWH(36, 40, 56, 42), const Radius.circular(9)), Paint()..color = ink..style = PaintingStyle.stroke..strokeWidth = 7);
    canvas.drawPath(Path()..moveTo(54, 79)..relativeLineTo(15, 0)..relativeLineTo(-15, 17)..close(), Paint()..color = ink);
    const pts = [64.0, 47.5, 66.8, 55.1, 74.9, 55.4, 68.6, 60.5, 70.8, 68.3, 64.0, 63.8, 57.2, 68.3, 59.4, 60.5, 53.1, 55.4, 61.2, 55.1];
    final star = Path()..moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) {
      star.lineTo(pts[i], pts[i + 1]);
    }
    canvas.drawPath(star..close(), Paint()..color = ink);
  }

  @override
  bool shouldRepaint(covariant CustomPainter old) => false;
}

/// Web "pageIn": fade and rise 10px over 320ms with the standard easing.
class PageIn extends StatelessWidget {
  const PageIn({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: 1),
        duration: Tk.dSlow,
        curve: Tk.ease,
        child: child,
        builder: (context, v, c) => Opacity(opacity: v, child: Transform.translate(offset: Offset(0, 10 * (1 - v)), child: c)),
      );
}

/// Pages swap instantly like the web router; the content animates in with [PageIn].
Route<T> flowRoute<T>(WidgetBuilder builder) => PageRouteBuilder<T>(
      pageBuilder: (c, _, _) => builder(c),
      transitionDuration: Duration.zero,
      reverseTransitionDuration: Duration.zero,
    );

/// .card
class FlowCard extends StatelessWidget {
  const FlowCard({super.key, required this.child, this.padding = const EdgeInsets.all(Tk.s5), this.onTap});
  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;
  @override
  Widget build(BuildContext context) {
    final box = DecoratedBox(
      decoration: BoxDecoration(color: Tk.surface, border: Border.all(color: Tk.border), borderRadius: BorderRadius.circular(Tk.rLg), boxShadow: Tk.shadowCard),
      child: Padding(padding: padding, child: child),
    );
    if (onTap == null) return box;
    return GestureDetector(behavior: HitTestBehavior.opaque, onTap: onTap, child: box);
  }
}

/// .card__title
class CardTitle extends StatelessWidget {
  const CardTitle(this.text, {super.key, this.icon});
  final String text;
  final IconData? icon;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: Tk.s3),
        child: Row(children: [
          if (icon != null) ...[Icon(icon, size: 16, color: Tk.muted), const SizedBox(width: Tk.s2)],
          Flexible(child: Text(text, style: flowText(Tk.tSm, w: FontWeight.w500, color: Tk.muted))),
        ]),
      );
}

enum Tone { neutral, success, warning, danger, info }

/// .badge
class FlowBadge extends StatelessWidget {
  const FlowBadge(this.label, {super.key, this.tone = Tone.neutral});
  final String label;
  final Tone tone;
  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (tone) {
      Tone.success => (Tk.tint(Tk.success, 0.10), Tk.success),
      Tone.warning => (Tk.tint(Tk.warning, 0.10), Tk.warning),
      Tone.danger => (Tk.tint(Tk.danger, 0.08), Tk.danger),
      Tone.info => (Tk.tint(Tk.info, 0.08), Tk.info),
      Tone.neutral => (Tk.surfaceHover, Tk.muted),
    };
    return Container(
      height: 24,
      padding: const EdgeInsets.symmetric(horizontal: Tk.s3),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
      child: Row(mainAxisSize: MainAxisSize.min, mainAxisAlignment: MainAxisAlignment.center, children: [
        Flexible(child: Text(label, overflow: TextOverflow.ellipsis, style: flowText(Tk.tXs, w: FontWeight.w500, color: fg, height: 1.1))),
      ]),
    );
  }
}

/// Empty state: circular icon + muted message, matching the web EmptyState.
class FlowEmpty extends StatelessWidget {
  const FlowEmpty(this.message, {super.key});
  final String message;
  @override
  Widget build(BuildContext context) {
    return FlowCard(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: Tk.s4),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(color: Tk.surfaceHover, shape: BoxShape.circle),
            child: Icon(LucideIcons.inbox, size: 20, color: Tk.subtle),
          ),
          const SizedBox(height: Tk.s3),
          Text(message, textAlign: TextAlign.center, style: flowText(Tk.tSm, color: Tk.muted)),
        ]),
      ),
    );
  }
}

/// Same tones as StatusBadge.tsx.
Tone statusTone(String status) => switch (status) {
      'IN_REVIEW' || 'AT_PURCHASING' => Tone.info,
      'RETURNED_TO_ADMIN' || 'RETURNED' => Tone.warning,
      'APPROVED' || 'PAID' => Tone.success,
      'CANCELLED' => Tone.danger,
      _ => Tone.neutral,
    };

/// .field: label above, 44px control, 12px radius, strong border.
/// For password fields (obscure), [showLabel] and [hideLabel] enable the show/hide icon at the end of the field.
class FlowField extends StatefulWidget {
  const FlowField({super.key, required this.label, required this.controller, this.hint, this.obscure = false, this.showLabel, this.hideLabel, this.keyboard, this.onSubmitted, this.onChanged, this.rtlAware = false});
  final ValueChanged<String>? onChanged;
  final bool rtlAware;
  final String label;
  final TextEditingController controller;
  final String? hint;
  final bool obscure;
  final String? showLabel;
  final String? hideLabel;
  final TextInputType? keyboard;
  final ValueChanged<String>? onSubmitted;
  @override
  State<FlowField> createState() => _FlowFieldState();
}

class _FlowFieldState extends State<FlowField> {
  bool _visible = false;
  @override
  Widget build(BuildContext context) {
    final f = widget;
    final canReveal = f.obscure && f.showLabel != null && f.hideLabel != null;
    OutlineInputBorder b(Color c, [double w = 1]) => OutlineInputBorder(borderRadius: BorderRadius.circular(Tk.rMd), borderSide: BorderSide(color: c, width: w));
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(f.label, style: flowText(Tk.tSm, w: FontWeight.w500, color: Tk.muted)),
      const SizedBox(height: Tk.s2),
      TextField(
        controller: f.controller,
        obscureText: f.obscure && !_visible,
        keyboardType: f.keyboard,
        onSubmitted: f.onSubmitted,
        onChanged: f.onChanged,
        textDirection: f.rtlAware ? null : TextDirection.ltr,
        style: flowText(Tk.tSm),
        cursorColor: Tk.focus,
        decoration: InputDecoration(
          hintText: f.hint,
          hintStyle: flowText(Tk.tSm, color: Tk.subtle),
          isDense: true,
          filled: true,
          fillColor: Tk.surface,
          constraints: const BoxConstraints(minHeight: Tk.control),
          contentPadding: const EdgeInsets.symmetric(horizontal: Tk.s3, vertical: 13),
          suffixIcon: canReveal
              ? IconButton(
                  tooltip: _visible ? f.hideLabel : f.showLabel,
                  icon: Icon(_visible ? Icons.visibility_off : Icons.visibility, size: 18, color: Tk.muted),
                  onPressed: () => setState(() => _visible = !_visible),
                )
              : null,
          border: b(Tk.borderStrong),
          enabledBorder: b(Tk.borderStrong),
          focusedBorder: b(Tk.focus, 1.5),
        ),
      ),
    ]);
  }
}

/// Bordered round icon button like `.topbar .btn--icon.btn--ghost`.
class RoundIconButton extends StatelessWidget {
  const RoundIconButton({super.key, required this.icon, required this.tooltip, required this.onPressed});
  final IconData icon;
  final String tooltip;
  final VoidCallback onPressed;
  @override
  Widget build(BuildContext context) => Tooltip(
        message: tooltip,
        child: GestureDetector(
          onTap: onPressed,
          child: Container(
            width: Tk.control,
            height: Tk.control,
            decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: Tk.border)),
            child: Icon(icon, size: 18, color: Tk.muted),
          ),
        ),
      );
}

/// Sticky top bar: logo, title, language and sign-out (the web sidebar's phone counterpart).
class FlowTopBar extends StatelessWidget implements PreferredSizeWidget {
  const FlowTopBar({super.key, this.leading, this.actions = const []});
  final Widget? leading;
  final List<Widget> actions;
  @override
  Size get preferredSize => const Size.fromHeight(60);
  @override
  Widget build(BuildContext context) => Container(
        decoration: BoxDecoration(color: Tk.tint(Tk.bg, 0.88), border: const Border(bottom: BorderSide(color: Tk.border))),
        child: SafeArea(
          bottom: false,
          child: SizedBox(
            height: 60,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: Tk.s4),
              child: Row(children: [
                ?leading,
                const Spacer(),
                for (final a in actions) ...[const SizedBox(width: Tk.s2), a],
              ]),
            ),
          ),
        ),
      );
}

/// Language switch: bordered pill with the target language name, as on the web topbar.
class LangPill extends StatelessWidget {
  const LangPill({super.key, required this.label, required this.onPressed});
  final String label;
  final VoidCallback onPressed;
  @override
  Widget build(BuildContext context) => GestureDetector(
        onTap: onPressed,
        child: Container(
          height: Tk.control,
          padding: const EdgeInsets.symmetric(horizontal: Tk.s4),
          alignment: Alignment.center,
          decoration: BoxDecoration(borderRadius: BorderRadius.circular(999), border: Border.all(color: Tk.border)),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            const Icon(LucideIcons.languages, size: 16, color: Tk.muted),
            const SizedBox(width: Tk.s2),
            Text(label, style: flowText(Tk.tSm, w: FontWeight.w500, color: Tk.muted)),
          ]),
        ),
      );
}

/// Loading placeholder with the web's shimmer (1.4s, standard easing).
class Skeleton extends StatefulWidget {
  const Skeleton({super.key, this.height = 16, this.width});
  final double height;
  final double? width;
  @override
  State<Skeleton> createState() => _SkeletonState();
}

class _SkeletonState extends State<Skeleton> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1400))..repeat();
  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: _c,
        builder: (context, _) {
          final p = Tk.ease.transform(_c.value);
          return Container(
            height: widget.height,
            width: widget.width,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(Tk.rSm),
              gradient: LinearGradient(
                begin: Alignment(-3 + 4 * p, 0),
                end: Alignment(-1 + 4 * p, 0),
                colors: const [Tk.surfaceHover, Tk.border, Tk.surfaceHover],
              ),
            ),
          );
        },
      );
}

/// A select field like the web `<select>`: tap to pick one option from a sheet.
class FlowPicker extends StatelessWidget {
  const FlowPicker({super.key, required this.label, required this.placeholder, required this.value, required this.options, required this.onChanged, this.onBeforeOpen});
  /// Lets the form fetch its options first when the list is still empty.
  final Future<void> Function()? onBeforeOpen;
  final String label;
  final String placeholder;
  final String? value;
  final Map<String, String> Function() options;
  final ValueChanged<String> onChanged;
  @override
  Widget build(BuildContext context) {
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(label, style: flowText(Tk.tSm, w: FontWeight.w500, color: Tk.muted)),
      const SizedBox(height: Tk.s2),
      InkWell(
        borderRadius: BorderRadius.circular(Tk.rMd),
        onTap: () async {
                if (options().isEmpty) await onBeforeOpen?.call();
                if (!context.mounted) return;
                final picked = await showModalBottomSheet<String>(
                  context: context,
                  backgroundColor: Tk.surface,
                  builder: (ctx) => SafeArea(
                    child: ListView(shrinkWrap: true, children: [
                      for (final e in options().entries) ListTile(title: Text(e.value, style: flowText(Tk.tSm)), selected: e.key == value, onTap: () => Navigator.of(ctx).pop(e.key)),
                    ]),
                  ),
                );
                if (picked != null) onChanged(picked);
              },
        child: Container(
          constraints: const BoxConstraints(minHeight: Tk.control),
          padding: const EdgeInsets.symmetric(horizontal: Tk.s3),
          decoration: BoxDecoration(color: Tk.surface, borderRadius: BorderRadius.circular(Tk.rMd), border: Border.all(color: Tk.borderStrong)),
          child: Row(children: [
            Expanded(child: Text(value == null ? placeholder : (options()[value] ?? placeholder), style: flowText(Tk.tSm, color: value == null ? Tk.subtle : Tk.text))),
            const Icon(LucideIcons.chevronDown, size: 16, color: Tk.subtle),
          ]),
        ),
      ),
    ]);
  }
}
