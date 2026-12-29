import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_links_dto.dart';

/// One linked paper: its number, Navision code, summary, state and
/// whether the cycle requires it.
class LinkedPaperRow extends StatelessWidget {
  const LinkedPaperRow({
    super.key,
    required this.paper,
    required this.t,
    required this.onOpen,
  });

  final LinkedPaperDto paper;
  final Strings t;
  final ValueChanged<String> onOpen;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    child: InkWell(
      onTap: () => onOpen(paper.id),
      child: Padding(
        padding: const EdgeInsets.only(bottom: Tk.s2),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    paper.numberLabel(t),
                    style: flowText(Tk.tSm, w: FontWeight.w600),
                  ),
                  if (paper.navCodeLabel != null)
                    Text(
                      paper.navCodeLabel!,
                      style: flowText(Tk.tSm, color: Palette.muted),
                    ),
                  Text(
                    paper.summary,
                    style: flowText(Tk.tSm, color: Palette.muted),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ),
            const SizedBox(width: Tk.s2),
            FlowBadge(t(paper.statusKey), tone: Tone.neutral),
            const SizedBox(width: Tk.s1),
            FlowBadge(
              paper.required ? t('linksRequired') : t('linksInformational'),
              tone: paper.required ? Tone.warning : Tone.success,
            ),
          ],
        ),
      ),
    ),
  );
}
