import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/widgets/shell_widgets_widgets/stage_strip.dart';
import 'package:material_ui/material_ui.dart';

/// One document in a shell list: its number and status, its summary,
/// where it sits on its cycle, and its amount.
class DocCard extends StatelessWidget {
  const DocCard({
    super.key,
    required this.doc,
    required this.strings,
    required this.onTap,
  });

  final ShellDocumentDto doc;
  final Strings strings;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => FlowCard(
    onTap: onTap,
    padding: const EdgeInsets.all(Tk.s3),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        DocCardHeader(doc: doc, strings: strings),
        const SizedBox(height: Tk.s1),
        Text(
          doc.summary,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: flowText(
            Tk.tSm,
            w: FontWeight.w600,
            color: Palette.text,
            height: 1.35,
          ),
        ),
        if (doc.showStageStrip) ...[
          const SizedBox(height: Tk.s2),
          DocumentStageStrip(
            step: doc.step?.toInt(),
            total: doc.totalSteps!.toInt(),
          ),
        ],
        if (doc.showAmountRow) ...[
          const SizedBox(height: Tk.s2),
          DocCardAmountRow(doc: doc),
        ],
      ],
    ),
  );
}

/// The document number beside its status badge.
class DocCardHeader extends StatelessWidget {
  const DocCardHeader({super.key, required this.doc, required this.strings});

  final ShellDocumentDto doc;
  final Strings strings;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(
        child: Row(
          children: [
            Flexible(
              child: Text(
                doc.number,
                textDirection: TextDirection.ltr,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: flowText(
                  Tk.t2xs,
                  w: FontWeight.w700,
                  color: Palette.accent,
                  letter: -0.02,
                ),
              ),
            ),
          ],
        ),
      ),
      FlowBadge(doc.statusLabel(strings), tone: statusTone(doc.status)),
    ],
  );
}

/// The amount on one side, the stage count on the other.
class DocCardAmountRow extends StatelessWidget {
  const DocCardAmountRow({super.key, required this.doc});

  final ShellDocumentDto doc;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      if (doc.amountLabel != null)
        Text(
          doc.amountLabel!,
          textDirection: TextDirection.ltr,
          style: flowText(Tk.t2xs, w: FontWeight.w600, color: Palette.muted),
        ),
      const Spacer(),
      if (doc.stepLabel != null)
        Text(
          doc.stepLabel!,
          textDirection: TextDirection.ltr,
          style: flowText(Tk.t2xs, w: FontWeight.w600, color: Palette.subtle),
        ),
    ],
  );
}
