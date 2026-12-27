import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_header_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections_widgets/document_panel_card.dart';

/// The paper original's custody record, editable by tracking.paper
/// accounts; the server enforces it too.
class DocumentCustodyCard extends StatelessWidget {
  const DocumentCustodyCard({
    super.key,
    required this.custody,
    required this.canPaper,
    required this.t,
    required this.onEdit,
  });

  final PaperCustodyDto custody;
  final bool canPaper;
  final Strings t;
  final VoidCallback onEdit;

  @override
  Widget build(BuildContext context) =>
      DocumentPanelCard(t('trackingPaperTitle'), LucideIcons.fileText, [
        if (canPaper)
          Align(
            alignment: AlignmentDirectional.centerEnd,
            child: TextButton(
              onPressed: onEdit,
              child: Text(
                custody.isEmpty ? t('paperRecord') : t('trackingPaperEdit'),
              ),
            ),
          ),
        if (custody.isEmpty)
          Text(
            t('trackingPaperNone'),
            style: flowText(Tk.tSm, color: Palette.muted),
          ),
        if (custody.holder != null)
          Text(
            '${t('paperHolder')}: ${Strings.iso(custody.holder!)}',
            style: flowText(Tk.tSm, height: 1.6),
          ),
        if (custody.location != null)
          Text(
            '${t('paperLocation')}: ${Strings.iso(custody.location!)}',
            style: flowText(Tk.tSm, height: 1.6),
          ),
      ]);
}
