import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_links_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections_widgets/document_panel_card.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections_widgets/linked_paper_group.dart';

/// The papers this one came from and the papers it produced, each
/// with its own state.
class DocumentLinksPanel extends StatelessWidget {
  const DocumentLinksPanel({
    super.key,
    required this.dto,
    required this.t,
    required this.onOpen,
  });

  final DocumentLinksDto dto;
  final Strings t;
  final ValueChanged<String> onOpen;

  @override
  Widget build(BuildContext context) {
    if (dto.isEmpty) return const SizedBox.shrink();
    return DocumentPanelCard(t('linksTitle'), LucideIcons.link, [
      LinkedPaperGroup(
        heading: t('linksFrom'),
        papers: dto.parents,
        t: t,
        onOpen: onOpen,
      ),
      if (dto.hasBoth) const SizedBox(height: Tk.s3),
      LinkedPaperGroup(
        heading: t('linksProduced'),
        papers: dto.children,
        t: t,
        onOpen: onOpen,
      ),
    ]);
  }
}
