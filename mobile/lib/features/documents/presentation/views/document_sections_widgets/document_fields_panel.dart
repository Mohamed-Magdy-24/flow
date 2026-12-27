import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_fields_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections_widgets/document_detail_row.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections_widgets/document_panel_card.dart';

/// The paper's own fields, labelled with the names its document type
/// gives them.
class DocumentFieldsPanel extends StatelessWidget {
  const DocumentFieldsPanel({super.key, required this.dto, required this.t});

  final DocumentFieldsDto dto;
  final Strings t;

  @override
  Widget build(BuildContext context) => DocumentPanelCard(
    t('detailTabsDetails'),
    LucideIcons.list,
    [for (final row in dto.rows) DocumentDetailRow(row.label, row.value)],
  );
}
