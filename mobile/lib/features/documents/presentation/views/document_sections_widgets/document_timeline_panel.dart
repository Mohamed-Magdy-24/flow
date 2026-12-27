import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_timeline_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections_widgets/document_panel_card.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections_widgets/timeline_step_row.dart';

/// The stages the paper has been through and the one it waits on,
/// with the decision, who took it, when, their comment and their
/// signature. Pending rows say who it is waiting for.
class DocumentTimelinePanel extends StatelessWidget {
  const DocumentTimelinePanel({
    super.key,
    required this.dto,
    required this.t,
    required this.signature,
  });

  final DocumentTimelineDto dto;
  final Strings t;
  final Future<List<int>?> Function(int stepNo, int revision) signature;

  @override
  Widget build(BuildContext context) {
    if (dto.isEmpty) {
      return DocumentPanelCard(t('detailTabsTimeline'), LucideIcons.history, [
        Text(
          t('detailTimelineEmpty'),
          style: flowText(Tk.tSm, color: Palette.muted),
        ),
      ]);
    }
    return DocumentPanelCard(t('detailTabsTimeline'), LucideIcons.history, [
      for (final row in dto.rows)
        TimelineStepRow(row: row, t: t, signature: signature),
    ]);
  }
}
