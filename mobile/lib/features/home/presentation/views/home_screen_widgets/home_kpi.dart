import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen_widgets/home_count_up.dart';
import 'package:material_ui/material_ui.dart';

/// One number with its caption in the hero card.
class HomeKpi extends StatelessWidget {
  const HomeKpi(this.value, this.label, {super.key, this.count});
  final String value, label;

  /// The same number as [value], when the dashboard supplied it as a number,
  /// so the card can count up to it instead of printing it straight.
  final int? count;
  @override
  Widget build(BuildContext context) => Expanded(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (count case final count?)
          HomeCountUp(
            count,
            textDirection: TextDirection.ltr,
            style: flowText(
              Tk.tLg,
              w: FontWeight.w700,
              color: Palette.heroText,
              letter: -0.03,
            ),
          )
        else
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
