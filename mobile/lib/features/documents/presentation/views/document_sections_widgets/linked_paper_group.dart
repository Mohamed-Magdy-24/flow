import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_links_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections_widgets/linked_paper_row.dart';

/// One direction of linked papers under its heading.
class LinkedPaperGroup extends StatelessWidget {
  const LinkedPaperGroup({
    super.key,
    required this.heading,
    required this.papers,
    required this.t,
    required this.onOpen,
  });

  final String heading;
  final List<LinkedPaperDto> papers;
  final Strings t;
  final ValueChanged<String> onOpen;

  @override
  Widget build(BuildContext context) {
    if (papers.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(heading, style: flowText(Tk.tSm, w: FontWeight.w600)),
        const SizedBox(height: Tk.s2),
        for (final paper in papers)
          LinkedPaperRow(paper: paper, t: t, onOpen: onOpen),
      ],
    );
  }
}
