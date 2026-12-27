import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_board_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_graph_board.dart';

/// The cycle board full screen, for a canvas too wide for the card.
class CycleGraphFullscreenPage extends StatelessWidget {
  const CycleGraphFullscreenPage({
    super.key,
    required this.dto,
    required this.t,
  });

  final CycleGraphBoardDto dto;
  final Strings t;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: FlowTopBar(
      leading: RoundIconButton(
        icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
        tooltip: t('canvas.exitFullscreen'),
        onPressed: () => Navigator.of(context).maybePop(),
      ),
    ),
    body: Padding(
      padding: const EdgeInsets.symmetric(horizontal: Tk.s3, vertical: Tk.s2),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            t('flow.cycleTitle'),
            style: flowText(Tk.tLg, w: FontWeight.w600),
          ),
          CycleGraphBoard(
            dto: dto,
            t: t,
            height: MediaQuery.sizeOf(context).height - 220,
            expandable: false,
          ),
        ],
      ),
    ),
  );
}
