import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_graph_panel.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_page_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_custody_card.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_custody_dialog.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_facts_card.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_header_strip.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_number_row.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_where_card.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/stale_document_banner.dart';

/// The top of the loaded paper: number, summary, stage strip, facts,
/// its cycle, where it is and who holds the original.
class DocumentPageHeader extends StatelessWidget {
  const DocumentPageHeader({super.key, required this.dto, required this.t});

  final DocumentPageDto dto;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final header = dto.header;
    final cards = <Widget>[
      if (dto.isStale)
        StaleDocumentBanner(
          t: t,
          lastRefreshedAt: dto.lastRefreshedAt,
          onRetry: () => context.read<DocumentCubit>().reload(),
        ),
      DocumentNumberRow(header: header, t: t),
      Padding(
        padding: const EdgeInsets.only(top: Tk.s1),
        child: Text(
          header.summary ?? '',
          style: flowText(
            Tk.tLg,
            w: FontWeight.w600,
            height: 1.3,
            letter: -0.02,
          ),
        ),
      ),
      if (header.currentStep != null && header.totalSteps != null) ...[
        const SizedBox(height: Tk.s3),
        DocumentHeaderStrip(
          step: header.currentStep!,
          total: header.totalSteps!,
        ),
      ],
      const SizedBox(height: Tk.s4),
      DocumentFactsCard(header: header, t: t),
      CycleGraphPanel(board: dto.board, progress: dto.progress, t: t),
      if (header.hasWhere) DocumentWhereCard(header: header, t: t),
      if (dto.hasPaper)
        DocumentCustodyCard(
          custody: dto.custody,
          canPaper: dto.canPaper,
          t: t,
          onEdit: () =>
              showDocumentCustodyDialog(context, custody: dto.custody, t: t),
        ),
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [for (final card in cards) PageIn(child: card)],
    );
  }
}
