import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// What is new for this account: the roles and capabilities granted
/// since the person last looked, named at the top of the Guide.
class GuideNewGrantsCard extends StatelessWidget {
  const GuideNewGrantsCard({
    super.key,
    required this.strings,
    required this.grantLabels,
  });

  final Strings strings;
  final List<String> grantLabels;

  @override
  Widget build(BuildContext context) {
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(LucideIcons.sparkles, size: 18, color: Palette.accent),
              const SizedBox(width: Tk.s2),
              Text(
                strings('guide.newTitle'),
                style: flowText(Tk.tMd, w: FontWeight.w600),
              ),
            ],
          ),
          const SizedBox(height: Tk.s2),
          Wrap(
            spacing: Tk.s2,
            runSpacing: Tk.s2,
            children: [
              for (final label in grantLabels)
                FlowBadge(label, tone: Tone.success),
            ],
          ),
          const SizedBox(height: Tk.s2),
          Text(
            strings('guide.newBody'),
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
        ],
      ),
    );
  }
}
