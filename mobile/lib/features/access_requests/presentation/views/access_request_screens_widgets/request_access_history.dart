import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_request_view_dto.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens_widgets/access_badges.dart';

/// The pending request: what was asked, why, and the withdraw action.
class MyPendingRequest extends StatelessWidget {
  const MyPendingRequest({
    super.key,
    required this.strings,
    required this.pending,
    required this.cancelling,
    required this.onCancel,
  });

  final Strings strings;
  final AccessRequestRowDto pending;
  final bool cancelling;
  final void Function(AccessRequestRowDto pending) onCancel;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      AccessBadges(labels: pending.askedLabels),
      const SizedBox(height: Tk.s2),
      Text(
        pending.reason,
        style: flowText(Tk.tXs, color: Palette.muted, height: 1.4),
      ),
      const SizedBox(height: Tk.s2),
      Row(
        children: [
          FlowBadge(strings('req.pending'), tone: Tone.warning),
          const Spacer(),
          TextButton(
            onPressed: cancelling ? null : () => onCancel(pending),
            child: Text(strings('req.cancel')),
          ),
        ],
      ),
    ],
  );
}

/// The answered requests, newest first.
class MyRequestHistory extends StatelessWidget {
  const MyRequestHistory({
    super.key,
    required this.strings,
    required this.history,
  });

  final Strings strings;
  final List<AccessRequestRowDto> history;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      const SizedBox(height: Tk.s3),
      Text(
        strings('req.history'),
        style: flowText(Tk.tXs, color: Palette.muted),
      ),
      for (final row in history) MyHistoryRow(row: row),
    ],
  );
}

class MyHistoryRow extends StatelessWidget {
  const MyHistoryRow({super.key, required this.row});

  final AccessRequestRowDto row;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s2),
    child: Row(
      children: [
        AccessStatusBadge(status: row.status),
        const SizedBox(width: Tk.s2),
        Expanded(
          child: Text(
            row.myHistoryNote,
            style: flowText(Tk.tXs, color: Palette.muted),
            overflow: TextOverflow.ellipsis,
          ),
        ),
      ],
    ),
  );
}

/// Withdrawing the pending request, confirmed with its reason.
class CancelRequestDialog extends StatelessWidget {
  const CancelRequestDialog({
    super.key,
    required this.strings,
    required this.reason,
  });

  final Strings strings;
  final String reason;

  @override
  Widget build(BuildContext context) => AlertDialog(
    backgroundColor: Palette.surface,
    title: Text(
      strings('req.cancel'),
      style: flowText(Tk.tLg, w: FontWeight.w600),
    ),
    content: Text(
      reason,
      style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(context, false),
        child: Text(strings('cancel')),
      ),
      FilledButton(
        onPressed: () => Navigator.pop(context, true),
        child: Text(strings('confirm')),
      ),
    ],
  );
}
