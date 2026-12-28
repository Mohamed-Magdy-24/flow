import 'package:flutter/services.dart' show HapticFeedback;
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/text_styles.dart';
import 'package:flow_mobile/core/theme/tokens.dart';

export 'package:flow_mobile/core/theme/theme_morph_veil.dart';

/// Micro-interactions (#33), mirroring the web tokens: a press answers
/// under the finger, a count arriving pops once and settles, a theme
/// change morphs instead of snapping, and a confirmation appears where
/// the action was. Transform/opacity only, restrained, and meaning
/// never rides on the animation alone — labels and semantics carry it.
/// Existing motion (PageIn, count-ups, skeletons) is not duplicated.

/// Press feedback: scales to [Tk.pressScale] while held, with a light
/// haptic tick on tap. Wraps the real control; semantics stay the
/// child's own.
class PressFeedback extends StatefulWidget {
  const PressFeedback({
    super.key,
    required this.child,
    this.onTap,
    this.haptic = true,
  });

  final Widget child;
  final VoidCallback? onTap;
  final bool haptic;

  @override
  State<PressFeedback> createState() => _PressFeedbackState();
}

class _PressFeedbackState extends State<PressFeedback> {
  final ValueNotifier<bool> _down = ValueNotifier(false);

  @override
  void dispose() {
    _down.dispose();
    super.dispose();
  }

  void _set(bool down) {
    if (mounted && _down.value != down) _down.value = down;
  }

  @override
  // Listener only watches the press for scale, so a control inside
  // (InkWell, button) keeps its own tap; the GestureDetector exists
  // solely when this wrapper itself is the tap target.
  Widget build(BuildContext context) => Listener(
    onPointerDown: (_) => _set(true),
    onPointerUp: (_) => _set(false),
    onPointerCancel: (_) => _set(false),
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: widget.onTap == null
          ? null
          : () {
              if (widget.haptic) HapticFeedback.selectionClick();
              widget.onTap!();
            },
      child: ValueListenableBuilder<bool>(
        valueListenable: _down,
        builder: (context, down, child) => AnimatedScale(
          scale: down ? Tk.pressScale : 1,
          duration: Tk.d1,
          curve: Tk.ease,
          child: child,
        ),
        child: widget.child,
      ),
    ),
  );
}

/// A badge/dot that pops once when its [count] changes (keyed remount
/// upstream or a new count here) and then rests. No pulse, no repeat.
class BadgePop extends StatelessWidget {
  const BadgePop({super.key, required this.count, required this.child});

  final int count;
  final Widget child;

  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
    key: ValueKey(count),
    tween: Tween(begin: Tk.badgePopScale, end: 1),
    duration: Tk.d3,
    curve: Tk.easeSpring,
    child: child,
    builder: (context, scale, child) =>
        Transform.scale(scale: scale, child: child),
  );
}

/// In-place confirmation: after an action succeeds, a check settles in
/// beside its label where the button was, announced to screen readers
/// as a live region. The label text is unchanged meaning, not icon-only.
class InPlaceConfirmation extends StatelessWidget {
  const InPlaceConfirmation({super.key, required this.label});

  final String label;

  @override
  Widget build(BuildContext context) => Semantics(
    liveRegion: true,
    label: label,
    child: ExcludeSemantics(
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          TweenAnimationBuilder<double>(
            tween: Tween(begin: Tk.badgePopScale, end: 1),
            duration: Tk.d3,
            curve: Tk.easeSpring,
            builder: (context, scale, child) =>
                Transform.scale(scale: scale, child: child),
            child: Icon(LucideIcons.check, size: 16, color: Palette.success),
          ),
          const SizedBox(width: Tk.s2),
          Flexible(
            child: Text(
              label,
              style: flowText(
                Tk.tSm,
                w: FontWeight.w600,
                color: Palette.success,
              ),
            ),
          ),
        ],
      ),
    ),
  );
}
