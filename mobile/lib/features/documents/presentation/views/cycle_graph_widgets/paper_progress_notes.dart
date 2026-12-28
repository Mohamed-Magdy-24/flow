import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_progress_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/blocker_holder_chip.dart';

/// The lines under the progress bar: quorum, forecast, who may act at
/// this stage, and why the paper is waiting — each only when it applies.
class PaperProgressNotes extends StatelessWidget {
  const PaperProgressNotes({super.key, required this.dto, required this.t});

  final PaperProgressDto dto;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final forecast = dto.forecastLabel(t);
    final stageAccess = dto.stageAccessLabel(t);
    final waitingReason = dto.waitingReasonLabel(t);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (dto.quorumRequired > 1) ...[
          const SizedBox(height: Tk.s2),
          Text(
            dto.quorumLabel(t),
            style: flowText(Tk.tSm, w: FontWeight.w600, color: Palette.muted),
          ),
        ],
        if (forecast != null) ...[
          const SizedBox(height: Tk.s2),
          Text(forecast, style: flowText(Tk.tSm, color: Palette.muted)),
        ],
        if (stageAccess != null) ...[
          const SizedBox(height: Tk.s2),
          Text(stageAccess, style: flowText(Tk.tSm, color: Palette.muted)),
        ],
        if (waitingReason != null) ...[
          const SizedBox(height: Tk.s2),
          Text(waitingReason, style: flowText(Tk.tSm, color: Palette.muted)),
        ],
      ],
    );
  }
}

/// The named people the paper waits on, as chips beside the label.
class PaperProgressHolders extends StatelessWidget {
  const PaperProgressHolders({super.key, required this.dto, required this.t});

  final PaperProgressDto dto;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    if (dto.holders.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s2),
      child: Wrap(
        spacing: Tk.s3,
        runSpacing: Tk.s1,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          Text(
            t('heldBy'),
            style: flowText(Tk.tSm, w: FontWeight.w600, color: Palette.muted),
          ),
          for (final holder in dto.holders) BlockerHolderChip(holder: holder),
        ],
      ),
    );
  }
}
