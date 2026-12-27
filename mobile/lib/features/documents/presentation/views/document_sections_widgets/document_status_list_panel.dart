import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_fields_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections_widgets/document_panel_card.dart';

/// Every status the type can reach, with the one the paper is
/// standing on marked, like the web's status list.
class DocumentStatusListPanel extends StatelessWidget {
  const DocumentStatusListPanel({
    super.key,
    required this.dto,
    required this.t,
  });

  final DocumentStatusListDto dto;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    if (dto.isEmpty) return const SizedBox.shrink();
    return DocumentPanelCard(t('detailStatusList'), LucideIcons.workflow, [
      for (final status in dto.statuses) DocumentStatusRow(status: status),
    ]);
  }
}

/// One reachable status, marked when the paper stands on it.
class DocumentStatusRow extends StatelessWidget {
  const DocumentStatusRow({super.key, required this.status});

  final DocumentStatusDto status;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s1),
    child: Row(
      children: [
        Icon(
          status.current ? LucideIcons.circleDot : LucideIcons.circle,
          size: 14,
          color: status.current ? Palette.accent : Palette.subtle,
        ),
        const SizedBox(width: Tk.s2),
        Expanded(
          child: Text(
            status.label,
            style: flowText(
              Tk.tSm,
              w: status.current ? FontWeight.w600 : FontWeight.w400,
            ),
          ),
        ),
      ],
    ),
  );
}
