import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/tokens.dart';

/// Theme morph: when the palette changes, a veil of the old canvas
/// fades over the new look for one base duration, so the swap eases
/// instead of snapping. Colours/contrast are the palettes' own; the
/// veil never intercepts touches and is gone when it settles.
class ThemeMorphVeil extends StatefulWidget {
  const ThemeMorphVeil({
    super.key,
    required this.paletteKey,
    required this.veilColor,
    required this.child,
  });

  /// Identity of the active palette (appearance + accent).
  final String paletteKey;

  /// The active canvas colour; the previous one becomes the veil.
  final Color veilColor;
  final Widget child;

  @override
  State<ThemeMorphVeil> createState() => _ThemeMorphVeilState();
}

class _ThemeMorphVeilState extends State<ThemeMorphVeil> {
  final ValueNotifier<({Color? veil, bool fading})> _veil = ValueNotifier((
    veil: null,
    fading: false,
  ));

  @override
  void dispose() {
    _veil.dispose();
    super.dispose();
  }

  @override
  void didUpdateWidget(ThemeMorphVeil old) {
    super.didUpdateWidget(old);
    if (old.paletteKey != widget.paletteKey) {
      _veil.value = (veil: old.veilColor, fading: false);
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _veil.value = (veil: _veil.value.veil, fading: true);
      });
    }
  }

  @override
  Widget build(BuildContext context) => Stack(
    children: [
      widget.child,
      ValueListenableBuilder<({Color? veil, bool fading})>(
        valueListenable: _veil,
        builder: (context, state, _) {
          final veil = state.veil;
          if (veil == null) return const SizedBox.shrink();
          return Positioned.fill(
            child: IgnorePointer(
              child: AnimatedOpacity(
                opacity: state.fading ? 0 : 1,
                duration: Tk.d3,
                curve: Tk.ease,
                onEnd: () {
                  if (mounted && state.fading) {
                    _veil.value = (veil: null, fading: false);
                  }
                },
                child: ColoredBox(color: veil),
              ),
            ),
          );
        },
      ),
    ],
  );
}
