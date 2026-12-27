import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_header_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections_widgets/document_panel_card.dart';

/// Where the paper is now and who holds it.
class DocumentWhereCard extends StatelessWidget {
  const DocumentWhereCard({super.key, required this.header, required this.t});

  final DocumentHeaderDto header;
  final Strings t;

  @override
  Widget build(BuildContext context) =>
      DocumentPanelCard(t('whereNow'), LucideIcons.mapPin, [
        if (header.whereStep != null)
          Text(
            '${t('stageN')} ${header.whereStep}',
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
        const SizedBox(height: Tk.s1),
        Text(
          header.holdersLabel(t).isEmpty
              ? t('noHolder')
              : '${t('heldBy')} ${header.holdersLabel(t)}',
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
      ]);
}
