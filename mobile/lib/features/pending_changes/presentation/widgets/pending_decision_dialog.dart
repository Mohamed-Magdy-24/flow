import 'package:material_ui/material_ui.dart';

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

class PendingDecisionDialog extends StatefulWidget {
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
  State<PendingDecisionDialog> createState() => _PendingDecisionDialogState();
}

class _PendingDecisionDialogState extends State<PendingDecisionDialog> {
  final _note = TextEditingController();

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  String get _confirmLabel => switch (widget.decision) {
    PendingDecision.approve => widget.strings('pendingChanges.approve'),
    PendingDecision.reject => widget.strings('pendingChanges.reject'),
    PendingDecision.cancel => widget.strings('pendingChanges.cancelMine'),
  };

  @override
  Widget build(BuildContext context) {
    final strings = widget.strings;
    return AlertDialog(
      title: Text(strings(widget.decision.titleKey)),
      content: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              strings(widget.decision.hintKey),
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
            const SizedBox(height: Tk.s3),
            PendingDiffList(strings: strings, diff: widget.change.diff),
            if (widget.decision != PendingDecision.cancel) ...[
              const SizedBox(height: Tk.s3),
              TextField(
                controller: _note,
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
          onPressed: () => Navigator.of(context).pop(_note.text),
          child: Text(_confirmLabel),
        ),
      ],
    );
  }
}
