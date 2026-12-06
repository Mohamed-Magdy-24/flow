import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/text_styles.dart';
import 'package:flow_mobile/core/theme/tokens.dart';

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
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(Tk.rPill)),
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
