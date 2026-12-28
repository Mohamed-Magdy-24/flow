import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/micro_interactions.dart';
import 'package:flow_mobile/core/theme/text_styles.dart';
import 'package:flow_mobile/core/theme/tokens.dart';

/// .card
class FlowCard extends StatelessWidget {
  const FlowCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(Tk.s5),
    this.onTap,
  });
  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;
  @override
  Widget build(BuildContext context) {
    // A plate is drawn, not floated: a hairline and a small radius, no shadow. What leaves the page
    // (a dialog, a toast) is the only thing that casts one.
    final box = DecoratedBox(
      decoration: BoxDecoration(
        color: Palette.surface,
        border: Border.all(color: Palette.rule),
        borderRadius: BorderRadius.circular(Tk.rLg),
      ),
      child: Padding(padding: padding, child: child),
    );
    if (onTap == null) return box;
    // A press answers: a quiet wash in the hover role, clipped to the plate's own corners.
    return PressFeedback(
      haptic: false,
      child: Material(
        color: Tk.transparent,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(Tk.rLg),
          splashColor: Palette.surfaceHover,
          highlightColor: Palette.surfaceHover,
          child: box,
        ),
      ),
    );
  }
}

/// .card__title
class CardTitle extends StatelessWidget {
  const CardTitle(this.text, {super.key, this.icon});
  final String text;
  final IconData? icon;

  /// A plate's title is a label with a rule, not a heading: small, tracked, quiet, and the figure
  /// under it is what the eye lands on.
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s3),
    child: Row(
      children: [
        if (icon != null) ...[
          Icon(icon, size: 14, color: Palette.subtle),
          const SizedBox(width: Tk.s2),
        ],
        Flexible(
          child: Text(
            text,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: flowText(
              Tk.t2xs,
              w: FontWeight.w700,
              color: Palette.subtle,
              letter: Tk.trackLabel,
            ),
          ),
        ),
        const SizedBox(width: Tk.s2),
        const Expanded(child: Divider(height: 1, thickness: 1)),
      ],
    ),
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
      Tone.success => (Tk.tint(Palette.success, 0.10), Palette.success),
      Tone.warning => (Tk.tint(Palette.warning, 0.10), Palette.warning),
      Tone.danger => (Tk.tint(Palette.danger, 0.08), Palette.danger),
      Tone.info => (Tk.tint(Palette.info, 0.08), Palette.info),
      Tone.neutral => (Palette.surfaceHover, Palette.muted),
    };
    // A status is a stamp: squared, small, tracked, and never the loudest thing on the row.
    return Container(
      // A floor, not a fixed height: at large text scaling the stamp grows
      // with its label instead of clipping it.
      constraints: const BoxConstraints(minHeight: 20),
      padding: const EdgeInsets.symmetric(horizontal: Tk.s2, vertical: 2),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(Tk.rXs),
        border: Border.all(color: Tk.tint(fg, 0.32)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Flexible(
            child: Text(
              label,
              overflow: TextOverflow.ellipsis,
              style: flowText(
                11,
                w: FontWeight.w700,
                color: fg,
                height: 1.1,
                letter: 0.03,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Empty state: circular icon + muted message, matching the web EmptyState.
/// An empty list says what is not there, in the product's own voice, and offers the one action that
/// fills it when there is one. A plate with a stamp, not a bare sentence on the canvas.
