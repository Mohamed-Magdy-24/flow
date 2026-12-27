import 'package:flow_mobile/core/theme/theme.dart';
import 'package:material_ui/material_ui.dart';

/// One number with its caption in the hero card.
class HomeKpi extends StatelessWidget {
  const HomeKpi(this.value, this.label, {super.key});
  final String value, label;
  @override
  Widget build(BuildContext context) => Expanded(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          value,
          textDirection: TextDirection.ltr,
          style: flowText(
            Tk.tLg,
            w: FontWeight.w700,
            color: Palette.heroText,
            letter: -0.03,
          ),
        ),
        const SizedBox(height: 2),
        Text(
          label.toUpperCase(),
          style: flowText(
            10,
            w: FontWeight.w700,
            color: Palette.heroMuted,
            height: 1.3,
            letter: Tk.trackLabel,
          ),
        ),
      ],
    ),
  );
}
