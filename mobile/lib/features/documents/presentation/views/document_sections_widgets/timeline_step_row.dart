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
          TimelineStepHeader(
            stepNo: stepNo,
            roleLabel: row.roleLabel,
            decisionLabel: decision == null
                ? t('detailPendingDecision')
                : t('detailDecision.$decision'),
            decided: decision != null,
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
            TimelineStepSignature(
              stepNo: stepNo,
              revision: row.revision,
              caption: row.signatureCaption,
              canLoad: row.canLoadSignature,
              load: signature,
            ),
        ],
      ),
    );
  }
}

/// The step number, its role and the decision badge.
class TimelineStepHeader extends StatelessWidget {
  const TimelineStepHeader({
    super.key,
    required this.stepNo,
    required this.roleLabel,
    required this.decisionLabel,
    required this.decided,
  });

  final int? stepNo;
  final String roleLabel;
  final String decisionLabel;
  final bool decided;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      if (stepNo != null)
        Text(
          Strings.ltr('$stepNo · '),
          style: flowText(Tk.tSm, w: FontWeight.w600),
        ),
      Expanded(
        child: Text(
          stepNo == null ? '' : roleLabel,
          style: flowText(Tk.tSm, w: FontWeight.w600),
        ),
      ),
      FlowBadge(
        decisionLabel,
        tone: decided ? Tone.success : Tone.neutral,
      ),
    ],
  );
}

/// The signature under a decided step: the stored image, or its caption when
/// the image cannot be loaded.
class TimelineStepSignature extends StatelessWidget {
  const TimelineStepSignature({
    super.key,
    required this.stepNo,
    required this.revision,
    required this.caption,
    required this.canLoad,
    required this.load,
  });

  final int? stepNo;
  final int? revision;
  final String? caption;
  final bool canLoad;
  final Future<List<int>?> Function(int stepNo, int revision) load;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s2),
    child: canLoad
        ? TimelineSignatureImage(
            stepNo: stepNo!,
            revision: revision!,
            load: load,
            signerName: caption,
          )
        : Text(
            caption ?? '',
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
  );
}
