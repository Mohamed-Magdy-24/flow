import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// The board's title and its note.
class CycleBoardIntro extends StatelessWidget {
  const CycleBoardIntro({super.key, required this.strings, required this.title});

  final Strings strings;
  final String title;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      PageIn(
        child: Text(
          title,
          style: flowText(
            Tk.tDisplay,
            w: FontWeight.w600,
            height: 1.15,
            letter: -0.68,
          ),
        ),
      ),
      const SizedBox(height: Tk.s2),
      PageIn(
        child: Text(
          strings('cycleBoardNote'),
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
      ),
      const SizedBox(height: Tk.s4),
    ],
  );
}
