import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/guide_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_screen_widgets/guide_target_opener.dart';

/// One A–Z Guide topic: what it is, and its Open button when the thing
/// itself lives in Settings.
class GuideTopicCard extends StatelessWidget {
  const GuideTopicCard({
    super.key,
    required this.strings,
    required this.me,
    required this.topic,
  });

  final Strings strings;
  final MeAccount me;
  final GuideTopicDto topic;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s3),
      child: FlowCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(topic.title, style: flowText(Tk.tMd, w: FontWeight.w600)),
            const SizedBox(height: Tk.s1),
            Text(
              topic.body,
              style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
            ),
            if (topic.target != null) ...[
              const SizedBox(height: Tk.s3),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: OutlinedButton.icon(
                  onPressed: () => openGuideTarget(context, topic.target, me),
                  icon: const Icon(LucideIcons.arrowUpRight, size: 16),
                  label: Text(strings('guide.open')),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
