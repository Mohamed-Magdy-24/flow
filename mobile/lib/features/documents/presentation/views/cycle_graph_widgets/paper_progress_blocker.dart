import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_progress_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/blocker_holder_chip.dart';

/// Progress bar + blocker on the paper itself: stage x/y, percent
/// cleared, days left, and the named people the paper waits on.
class PaperProgressBlocker extends StatelessWidget {
  const PaperProgressBlocker({super.key, required this.dto, required this.t});

  final PaperProgressDto dto;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    if (dto.isEmpty) return const SizedBox.shrink();
    final daysLabel = dto.daysLabel(t);
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s3),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                dto.stageLabel(t),
                style: flowText(Tk.tSm, w: FontWeight.w600),
              ),
              if (daysLabel != null)
                Text(
                  daysLabel,
                  style: flowText(
                    Tk.tSm,
                    w: dto.overdue ? FontWeight.w600 : FontWeight.w400,
                    color: dto.overdue ? Palette.danger : Palette.muted,
                  ),
                ),
            ],
          ),
          const SizedBox(height: Tk.s1),
          ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: LinearProgressIndicator(
              value: dto.fraction,
              minHeight: 8,
              backgroundColor: Palette.surfaceMuted,
              valueColor: AlwaysStoppedAnimation<Color>(Palette.accent),
            ),
          ),
          if (dto.quorumRequired > 1) ...[
            const SizedBox(height: Tk.s2),
            Text(
              dto.quorumLabel(t),
              style: flowText(Tk.tSm, w: FontWeight.w600, color: Palette.muted),
            ),
          ],
          if (dto.holders.isNotEmpty) ...[
            const SizedBox(height: Tk.s2),
            Wrap(
              spacing: Tk.s3,
              runSpacing: Tk.s1,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Text(
                  t('heldBy'),
                  style: flowText(
                    Tk.tSm,
                    w: FontWeight.w600,
                    color: Palette.muted,
                  ),
                ),
                for (final holder in dto.holders)
                  BlockerHolderChip(holder: holder),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
