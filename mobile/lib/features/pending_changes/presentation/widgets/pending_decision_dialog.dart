import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/text_entry_cubit.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';
import 'package:flow_mobile/features/pending_changes/presentation/widgets/pending_diff_list.dart';

/// The decision prompt: the diff in front of the checker again, with room for
/// the reason that lands on the record. Withdrawal asks no reason. Resolves
/// with the note, or null when the person backs out.
Future<String?> showPendingDecisionDialog(
  BuildContext context, {
  required Strings strings,
  required PendingChange change,
  required PendingDecision decision,
}) => showDialog<String>(
  context: context,
  builder: (context) => PendingDecisionDialog(
    strings: strings,
    change: change,
    decision: decision,
  ),
);

class PendingDecisionDialog extends StatelessWidget {
  const PendingDecisionDialog({
    super.key,
    required this.strings,
    required this.change,
    required this.decision,
  });

  final Strings strings;
  final PendingChange change;
  final PendingDecision decision;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (_) => TextEntryCubit(),
    child: PendingDecisionDialogBody(
      strings: strings,
      change: change,
      decision: decision,
    ),
  );
}

/// The decision prompt's body; the note lives in [TextEntryCubit].
class PendingDecisionDialogBody extends StatelessWidget {
  const PendingDecisionDialogBody({
    super.key,
    required this.strings,
    required this.change,
    required this.decision,
  });

  final Strings strings;
  final PendingChange change;
  final PendingDecision decision;

  String get _confirmLabel => switch (decision) {
    PendingDecision.approve => strings('pendingChanges.approve'),
    PendingDecision.reject => strings('pendingChanges.reject'),
    PendingDecision.cancel => strings('pendingChanges.cancelMine'),
  };

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(strings(decision.titleKey)),
      content: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              strings(decision.hintKey),
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
            const SizedBox(height: Tk.s3),
            PendingDiffList(strings: strings, diff: change.diff),
            if (decision != PendingDecision.cancel) ...[
              const SizedBox(height: Tk.s3),
              TextField(
                onChanged: context.read<TextEntryCubit>().changed,
                maxLength: 500,
                maxLines: 3,
                decoration: InputDecoration(
                  labelText: strings('pendingChanges.reason'),
                  helperText: strings('pendingChanges.reasonHint'),
                ),
              ),
            ],
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(strings('cancel')),
        ),
        FilledButton(
          onPressed: () =>
              Navigator.of(context).pop(context.read<TextEntryCubit>().state),
          child: Text(_confirmLabel),
        ),
      ],
    );
  }
}
