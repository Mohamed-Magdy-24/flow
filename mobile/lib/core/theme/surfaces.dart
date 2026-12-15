import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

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
    return Material(
      color: Tk.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(Tk.rLg),
        splashColor: Palette.surfaceHover,
        highlightColor: Palette.surfaceHover,
        child: box,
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
      height: 20,
      padding: const EdgeInsets.symmetric(horizontal: Tk.s2),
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
class FlowEmpty extends StatelessWidget {
  const FlowEmpty(
    this.title, {
    super.key,
    this.body,
    this.action,
    this.icon = LucideIcons.inbox,
  });
  final String title;
  final String? body;
  final Widget? action;
  final IconData icon;
  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      child: FlowCard(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: Tk.s4),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              // Squared like every other stamp in the product: a circle here would be the one bubble left.
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: Palette.surfaceMuted,
                  border: Border.all(color: Palette.borderStrong),
                  borderRadius: BorderRadius.circular(Tk.rSm),
                ),
                child: Icon(icon, size: 20, color: Palette.subtle),
              ),
              const SizedBox(height: Tk.s3),
              Text(
                title,
                textAlign: TextAlign.center,
                style: flowText(
                  Tk.tSm,
                  w: FontWeight.w600,
                  color: Palette.text,
                ),
              ),
              if (body != null) ...[
                const SizedBox(height: Tk.s2),
                Text(
                  body!,
                  textAlign: TextAlign.center,
                  style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
                ),
              ],
              if (action != null) ...[const SizedBox(height: Tk.s3), action!],
            ],
          ),
        ),
      ),
    );
  }
}

/// A list that could not load says what happened and offers the way back, instead of a sentence with
/// nothing to press.
class FlowFailed extends StatelessWidget {
  const FlowFailed({
    super.key,
    required this.message,
    this.onRetry,
    this.retryLabel,
  });
  final String message;
  final VoidCallback? onRetry;
  final String? retryLabel;
  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      child: FlowCard(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: Tk.s4),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: Palette.dangerBg,
                  border: Border.all(color: Palette.danger),
                  borderRadius: BorderRadius.circular(Tk.rSm),
                ),
                child: Icon(
                  LucideIcons.triangleAlert,
                  size: 20,
                  color: Palette.danger,
                ),
              ),
              const SizedBox(height: Tk.s3),
              Text(
                message,
                textAlign: TextAlign.center,
                style: flowText(Tk.tSm, color: Palette.text, height: 1.5),
              ),
              if (onRetry != null) ...[
                const SizedBox(height: Tk.s3),
                OutlinedButton(
                  onPressed: onRetry,
                  child: Text(retryLabel ?? ''),
                ),
              ],
            ],
          ),
        ),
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

/// Loading placeholder with the web's shimmer (--duration-shimmer, standard easing).
class Skeleton extends StatefulWidget {
  const Skeleton({super.key, this.height = 16, this.width});
  final double height;
  final double? width;
  @override
  State<Skeleton> createState() => _SkeletonState();
}

class _SkeletonState extends State<Skeleton>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: Tk.dShimmer,
  );
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Reduced motion: the plate holds still and simply says it is loading.
    if (MediaQuery.disableAnimationsOf(context)) {
      _c.stop();
    } else if (!_c.isAnimating) {
      _c.repeat();
    }
  }
  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Reduced motion: the placeholder stands still instead of shimmering forever.
    if (MediaQuery.disableAnimationsOf(context)) {
      _c.stop();
    } else if (!_c.isAnimating) {
      _c.repeat();
    }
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
            colors: [
              Palette.surfaceHover,
              Palette.border,
              Palette.surfaceHover,
            ],
          ),
        ),
      );
    },
  );
}
