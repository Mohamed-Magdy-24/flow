import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_trail_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections_widgets/document_panel_card.dart';

/// The custody trail, one line per hand-over and decision.
class DocumentTrailCard extends StatelessWidget {
  const DocumentTrailCard({super.key, required this.trail, required this.t});

  final DocumentTrailDto trail;
  final Strings t;

  @override
  Widget build(BuildContext context) =>
      DocumentPanelCard(t('trail'), LucideIcons.history, [
        for (final line in trail.lines(t))
          Padding(
            padding: const EdgeInsets.only(bottom: Tk.s1),
            child: Text(line, style: flowText(Tk.tSm, height: 1.5)),
          ),
      ]);
}
