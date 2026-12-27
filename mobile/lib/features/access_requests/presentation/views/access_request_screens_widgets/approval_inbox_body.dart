import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_inbox_view_dto.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_request_view_dto.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens_widgets/access_decision_dialogs.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens_widgets/pending_request_card.dart';

/// Failure, loading, empty note, or the inbox list.
class ApprovalInboxBody extends StatelessWidget {
  const ApprovalInboxBody({
    super.key,
    required this.strings,
    required this.dto,
    required this.busyIds,
    required this.onRetry,
    required this.onApprove,
    required this.onEdit,
    required this.onReject,
  });

  final Strings strings;
  final ApprovalInboxViewDto dto;
  final Set<String> busyIds;
  final VoidCallback onRetry;
  final void Function(AccessRequestRowDto row) onApprove;
  final void Function(AccessRequestRowDto row) onEdit;
  final void Function(AccessRequestRowDto row) onReject;

  @override
  Widget build(BuildContext context) => switch (dto.phase) {
    AccessCardPhase.failed => FlowErrorView(
      message: dto.failureMessage!,
      retryLabel: strings('retry'),
      onRetry: onRetry,
    ),
    AccessCardPhase.loading => FlowLoadingView(size: 64),
    AccessCardPhase.ready when dto.isEmpty => FlowEmptyView(
      message: strings('req.empty'),
    ),
    AccessCardPhase.ready => ApprovalInboxList(
      strings: strings,
      dto: dto,
      busyIds: busyIds,
      onApprove: onApprove,
      onEdit: onEdit,
      onReject: onReject,
    ),
  };
}

/// Title, subtitle, pending cards, then the answered ones.
class ApprovalInboxList extends StatelessWidget {
  const ApprovalInboxList({
    super.key,
    required this.strings,
    required this.dto,
    required this.busyIds,
    required this.onApprove,
    required this.onEdit,
    required this.onReject,
  });

  final Strings strings;
  final ApprovalInboxViewDto dto;
  final Set<String> busyIds;
  final void Function(AccessRequestRowDto row) onApprove;
  final void Function(AccessRequestRowDto row) onEdit;
  final void Function(AccessRequestRowDto row) onReject;

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
    children: [
      Text(
        strings('req.title'),
        style: flowText(
          Tk.tDisplay,
          w: FontWeight.w600,
          height: 1.15,
          letter: -0.68,
        ),
      ),
      Text(
        strings('req.subtitle'),
        style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
      ),
      const SizedBox(height: Tk.s3),
      for (final row in dto.pending)
        PendingRequestCard(
          strings: strings,
          row: row,
          busy: busyIds.contains(row.id),
          onReject: onReject,
          onEdit: onEdit,
          onApprove: onApprove,
        ),
      if (dto.history.isNotEmpty) ...[
        Padding(
          padding: const EdgeInsets.only(top: Tk.s3, bottom: Tk.s2),
          child: Text(
            strings('req.history'),
            style: flowText(Tk.tSm, w: FontWeight.w600, color: Palette.muted),
          ),
        ),
        for (final row in dto.history) HistoryRequestCard(row: row),
      ],
    ],
  );
}
