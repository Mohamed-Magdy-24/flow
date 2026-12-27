import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_request_view_dto.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens_widgets/access_badges.dart';

/// One pending request in the approver inbox: who asked, what they hold,
/// what they asked for, and the three answers.
class PendingRequestCard extends StatelessWidget {
  const PendingRequestCard({
    super.key,
    required this.strings,
    required this.row,
    required this.busy,
    required this.onReject,
    required this.onEdit,
    required this.onApprove,
  });

  final Strings strings;
  final AccessRequestRowDto row;
  final bool busy;
  final void Function(AccessRequestRowDto row) onReject;
  final void Function(AccessRequestRowDto row) onEdit;
  final void Function(AccessRequestRowDto row) onApprove;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        PendingRequestHeader(row: row),
        const SizedBox(height: Tk.s2),
        Text(
          strings('req.current'),
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
        const SizedBox(height: Tk.s1),
        AccessBadges(labels: row.currentLabels),
        const SizedBox(height: Tk.s2),
        Text(
          strings('req.askedFor'),
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
        const SizedBox(height: Tk.s1),
        AccessBadges(labels: row.askedLabels),
        const SizedBox(height: Tk.s2),
        Text(
          row.reason,
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
        if (row.needsTop)
          Padding(
            padding: const EdgeInsets.only(top: Tk.s2),
            child: Text(
              strings('req.needsTop'),
              style: flowText(Tk.tXs, color: Palette.warning),
            ),
          ),
        const SizedBox(height: Tk.s3),
        PendingRequestActions(
          strings: strings,
          row: row,
          busy: busy,
          onReject: onReject,
          onEdit: onEdit,
          onApprove: onApprove,
        ),
      ],
    ),
  );
}

/// The requester's name and public id, with their job, department,
/// locations and email under it.
class PendingRequestHeader extends StatelessWidget {
  const PendingRequestHeader({super.key, required this.row});

  final AccessRequestRowDto row;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              row.requesterLine,
              style: flowText(Tk.tSm, w: FontWeight.w600),
            ),
            if (row.subtitle.isNotEmpty)
              Text(
                row.subtitle,
                style: flowText(Tk.tXs, color: Palette.muted, height: 1.4),
              ),
          ],
        ),
      ),
    ],
  );
}

/// Reject, edit-and-approve, approve as asked. Approve is disabled when
/// the ask needs a higher approver than this one.
class PendingRequestActions extends StatelessWidget {
  const PendingRequestActions({
    super.key,
    required this.strings,
    required this.row,
    required this.busy,
    required this.onReject,
    required this.onEdit,
    required this.onApprove,
  });

  final Strings strings;
  final AccessRequestRowDto row;
  final bool busy;
  final void Function(AccessRequestRowDto row) onReject;
  final void Function(AccessRequestRowDto row) onEdit;
  final void Function(AccessRequestRowDto row) onApprove;

  @override
  Widget build(BuildContext context) => Wrap(
    alignment: WrapAlignment.end,
    spacing: Tk.s1,
    runSpacing: Tk.s1,
    children: [
      TextButton(
        onPressed: busy ? null : () => onReject(row),
        child: Text(strings('req.reject')),
      ),
      TextButton(
        onPressed: busy ? null : () => onEdit(row),
        child: Text(strings('req.edit')),
      ),
      FilledButton(
        onPressed: row.needsTop || busy ? null : () => onApprove(row),
        child: Text(strings('req.approve')),
      ),
    ],
  );
}
