import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/portal/presentation/dtos/portal_view_dto.dart';
import 'package:flow_mobile/features/portal/presentation/views/portal_screen_widgets/portal_connection_picker.dart';
import 'package:flow_mobile/features/portal/presentation/views/portal_screen_widgets/portal_paper_card.dart';

/// Below the connect card: loading, failure, no connections, or the picker
/// with the chosen connection's papers.
class PortalConnectionsSection extends StatelessWidget {
  const PortalConnectionsSection({
    super.key,
    required this.dto,
    required this.connectionId,
    required this.query,
    required this.type,
    required this.from,
    required this.to,
    required this.papers,
    required this.papersLoaded,
    required this.onConnectionChanged,
    required this.onSearch,
    required this.onPickFrom,
    required this.onPickTo,
    required this.onDisconnect,
    required this.onOpenPaper,
    required this.onAct,
  });

  final PortalViewDto dto;
  final String? connectionId;
  final TextEditingController query;
  final TextEditingController type;
  final String? from;
  final String? to;
  final List<PortalPaperDto> papers;
  final bool papersLoaded;
  final ValueChanged<String?> onConnectionChanged;
  final VoidCallback onSearch;
  final VoidCallback onPickFrom;
  final VoidCallback onPickTo;
  final VoidCallback onDisconnect;
  final ValueChanged<PortalPaperDto> onOpenPaper;
  final void Function(PortalPaperDto paper, PortalAction action) onAct;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return switch (dto.phase) {
      PortalPhase.loading => FlowLoadingView(size: 64, inCard: true),
      PortalPhase.failed => FlowCard(
        child: Text(
          dto.failureLabel!,
          style: flowText(Tk.tSm, color: Palette.muted),
        ),
      ),
      PortalPhase.ready when dto.showEmpty => FlowEmpty(
        t('portal.noConnections'),
      ),
      PortalPhase.ready => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          PortalConnectionPicker(
            connections: dto.connections,
            connectionId: connectionId,
            query: query,
            type: type,
            from: from,
            to: to,
            onConnectionChanged: onConnectionChanged,
            onSearch: onSearch,
            onPickFrom: onPickFrom,
            onPickTo: onPickTo,
            onDisconnect: onDisconnect,
          ),
          const SizedBox(height: Tk.s4),
          if (papersLoaded && papers.isEmpty)
            FlowEmpty(t('portal.empty'))
          else
            for (final paper in papers)
              PortalPaperCard(
                paper: paper,
                onOpen: () => onOpenPaper(paper),
                onAct: (action) => onAct(paper, action),
              ),
        ],
      ),
    };
  }
}
