import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_timeline_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections_widgets/timeline_signature_image.dart';

/// One stage of the timeline: its decision (or that it is pending),
/// who holds or held it, when, their comment and their signature.
class TimelineStepRow extends StatelessWidget {
  const TimelineStepRow({
    super.key,
    required this.row,
    required this.t,
    required this.signature,
  });

  final TimelineStepDto row;
  final Strings t;
  final Future<List<int>?> Function(int stepNo, int revision) signature;

  @override
  Widget build(BuildContext context) {
    final stepNo = row.stepNo;
    final decision = row.decision;
    final assignee = row.assigneeName;
    final comment = row.comment;
    final decidedAt = row.decidedAt;
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s3),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              if (stepNo != null)
                Text(
                  Strings.ltr('$stepNo · '),
                  style: flowText(Tk.tSm, w: FontWeight.w600),
                ),
              Expanded(
                child: Text(
                  stepNo == null ? '' : row.roleLabel,
                  style: flowText(Tk.tSm, w: FontWeight.w600),
                ),
              ),
              FlowBadge(
                decision == null
                    ? t('detailPendingDecision')
                    : t('detailDecision.$decision'),
                tone: decision == null ? Tone.neutral : Tone.success,
              ),
            ],
          ),
          const SizedBox(height: Tk.s1),
          Text(
            decision == null
                ? (assignee == null
                      ? t('detailNoHolder')
                      : t('detailWaitingFor').replaceAll('{names}', assignee))
                : (assignee ?? ''),
            style: flowText(Tk.tSm, color: Palette.muted),
          ),
          if (decidedAt != null)
            Text(
              formatTimestamp(decidedAt, isAr: t.isAr),
              textDirection: TextDirection.ltr,
              style: flowText(Tk.tXs, color: Palette.subtle),
            ),
          if (comment != null)
            Padding(
              padding: const EdgeInsets.only(top: Tk.s1),
              child: Text(comment, style: flowText(Tk.tSm, height: 1.5)),
            ),
          if (row.signed)
            Padding(
              padding: const EdgeInsets.only(top: Tk.s2),
              child: row.canLoadSignature
                  ? TimelineSignatureImage(
                      stepNo: stepNo!,
                      revision: row.revision!,
                      load: signature,
                      signerName: row.signatureCaption,
                    )
                  : Text(
                      row.signatureCaption ?? '',
                      style: flowText(Tk.tXs, color: Palette.muted),
                    ),
            ),
        ],
      ),
    );
  }
}
