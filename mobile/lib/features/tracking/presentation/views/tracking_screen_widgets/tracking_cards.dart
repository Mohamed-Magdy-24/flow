import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/tracking/presentation/dtos/tracking_view_dto.dart';

/// One stuck paper: its number, how long it has waited, and where it sits.
class TrackingStuckCard extends StatelessWidget {
  const TrackingStuckCard({
    super.key,
    required this.paper,
    required this.onOpenDoc,
  });

  final TrackingStuckDto paper;
  final void Function(String id) onOpenDoc;

  @override
  Widget build(BuildContext context) => FlowCard(
    onTap: () => onOpenDoc(paper.id),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                paper.number,
                textDirection: TextDirection.ltr,
                style: flowText(Tk.tMd, w: FontWeight.w600),
              ),
            ),
            FlowBadge(paper.waitLabel, tone: Tone.warning),
          ],
        ),
        const SizedBox(height: Tk.s1),
        Text(
          paper.summary,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
        const SizedBox(height: Tk.s1),
        Text(paper.metaLine, style: flowText(Tk.tXs, color: Palette.subtle)),
      ],
    ),
  );
}

/// One holder: their name, their oldest paper, and how many they hold.
class TrackingHolderCard extends StatelessWidget {
  const TrackingHolderCard({
    super.key,
    required this.holder,
    required this.onOpenDoc,
  });

  final TrackingHolderDto holder;
  final void Function(String id) onOpenDoc;

  @override
  Widget build(BuildContext context) => FlowCard(
    onTap: holder.oldestDocumentId == null
        ? null
        : () => onOpenDoc(holder.oldestDocumentId!),
    child: Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(holder.name, style: flowText(Tk.tMd, w: FontWeight.w600)),
              const SizedBox(height: Tk.s1),
              if (holder.oldestLine case final String line)
                Text(
                  line,
                  textDirection: TextDirection.ltr,
                  style: flowText(Tk.tXs, color: Palette.subtle),
                ),
            ],
          ),
        ),
        FlowBadge(holder.countLabel, tone: Tone.info),
      ],
    ),
  );
}
