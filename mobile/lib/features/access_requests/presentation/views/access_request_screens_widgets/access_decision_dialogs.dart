import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/text_entry_cubit.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_request_view_dto.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens_widgets/access_badges.dart';

/// Approving as asked, confirmed with who and what.
class ApproveRequestDialog extends StatelessWidget {
  const ApproveRequestDialog({
    super.key,
    required this.strings,
    required this.row,
  });

  final Strings strings;
  final AccessRequestRowDto row;

  @override
  Widget build(BuildContext context) => AlertDialog(
    backgroundColor: Palette.surface,
    title: Text(
      strings('req.approve'),
      style: flowText(Tk.tLg, w: FontWeight.w600),
    ),
    content: SingleChildScrollView(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(row.requesterName, style: flowText(Tk.tSm, w: FontWeight.w600)),
          const SizedBox(height: Tk.s2),
          AccessBadges(labels: row.askedLabels),
        ],
      ),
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

/// Rejecting, with the note the requester will read.
class RejectRequestDialog extends StatelessWidget {
  const RejectRequestDialog({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (_) => TextEntryCubit(),
    child: RejectRequestDialogBody(strings: strings),
  );
}

/// The rejection prompt; the note lives in [TextEntryCubit].
class RejectRequestDialogBody extends StatelessWidget {
  const RejectRequestDialogBody({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) => AlertDialog(
    backgroundColor: Palette.surface,
    title: Text(
      strings('req.rejectTitle'),
      style: flowText(Tk.tLg, w: FontWeight.w600),
    ),
    content: SingleChildScrollView(
      child: FlowField(
        label: strings('req.note'),
        optional: true,
        initialValue: '',
        onChanged: context.read<TextEntryCubit>().changed,
        rtlAware: true,
      ),
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(context, null),
        child: Text(strings('cancel')),
      ),
      FilledButton(
        onPressed: () =>
            Navigator.pop(context, context.read<TextEntryCubit>().trimmed),
        child: Text(strings('req.reject')),
      ),
    ],
  );
}

/// One answered request in the approver inbox.
class HistoryRequestCard extends StatelessWidget {
  const HistoryRequestCard({super.key, required this.row});

  final AccessRequestRowDto row;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                row.requesterName,
                style: flowText(Tk.tSm, w: FontWeight.w600),
              ),
            ),
            AccessStatusBadge(status: row.status),
          ],
        ),
        const SizedBox(height: Tk.s2),
        AccessBadges(labels: row.askedLabels),
        if (row.decisionNote != null)
          Padding(
            padding: const EdgeInsets.only(top: Tk.s2),
            child: Text(
              row.decisionNote!,
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
          ),
        if (row.decidedByLabel != null)
          Padding(
            padding: const EdgeInsets.only(top: Tk.s1),
            child: Text(
              row.decidedByLabel!,
              style: flowText(Tk.tXs, color: Palette.subtle),
            ),
          ),
      ],
    ),
  );
}
