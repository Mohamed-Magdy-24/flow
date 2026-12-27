import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:material_ui/material_ui.dart';

/// This month's submitted count with the change against last month;
/// either piece is omitted when the dashboard did not supply it.
class HomeThisMonthHeadline extends StatelessWidget {
  const HomeThisMonthHeadline({
    super.key,
    required this.submittedLabel,
    required this.deltaLabel,
    required this.strings,
  });

  final String? submittedLabel;
  final String? deltaLabel;
  final Strings strings;

  @override
  Widget build(BuildContext context) {
    final submittedLabel = this.submittedLabel;
    final deltaLabel = this.deltaLabel;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            if (submittedLabel != null)
              Text(
                submittedLabel,
                textDirection: TextDirection.ltr,
                style: flowText(
                  Tk.tHero,
                  w: FontWeight.w700,
                  color: Palette.heroText,
                  height: 1.0,
                  letter: -0.03,
                ),
              ),
            const SizedBox(width: Tk.s2),
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Text(
                strings('home.thisMonth'),
                style: flowText(Tk.tXs, color: Palette.heroMuted),
              ),
            ),
          ],
        ),
        if (deltaLabel != null)
          Padding(
            padding: const EdgeInsets.only(top: Tk.s2),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              decoration: BoxDecoration(
                color: Tk.tint(Palette.heroText, 0.12),
                borderRadius: BorderRadius.circular(Tk.rXs),
              ),
              child: Text(
                deltaLabel,
                textDirection: TextDirection.ltr,
                style: flowText(
                  Tk.t2xs,
                  w: FontWeight.w700,
                  color: Palette.heroText,
                ),
              ),
            ),
          ),
      ],
    );
  }
}
