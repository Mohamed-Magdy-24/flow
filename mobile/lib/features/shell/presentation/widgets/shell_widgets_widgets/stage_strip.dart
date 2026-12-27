import 'package:flow_mobile/core/theme/theme.dart';
import 'package:material_ui/material_ui.dart';

/// The paper's position on its own cycle, as a strip of ticks: decided
/// stages quiet, the stage holding it now in the accent, the ones ahead
/// drawn as empty tracks. Same reading as the web card.
class DocumentStageStrip extends StatelessWidget {
  const DocumentStageStrip({
    super.key,
    required this.step,
    required this.total,
  });

  final int? step;
  final int total;

  @override
  Widget build(BuildContext context) {
    final now = step ?? 0;
    return Row(
      children: [
        for (var i = 1; i <= total; i++) ...[
          if (i > 1) const SizedBox(width: 3),
          Expanded(
            child: Container(
              height: i == now ? 5 : 3,
              decoration: BoxDecoration(
                color: i == now
                    ? Palette.accent
                    : i < now
                    ? Tk.tint(Palette.accent, 0.45)
                    : Palette.surfaceMuted,
                borderRadius: BorderRadius.circular(Tk.rXs),
              ),
            ),
          ),
        ],
      ],
    );
  }
}
