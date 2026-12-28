import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_notification_dto.dart';
import 'package:material_ui/material_ui.dart';

/// One notification: a dot while it is unread, its sentence, and — while
/// the paper still stands in review — Approve / Return buttons that decide
/// from the notification itself (#36). The decision is confirmed first and
/// the server re-checks authority, version and signature as on the paper.
class NoteCard extends StatelessWidget {
  const NoteCard({
    super.key,
    required this.note,
    required this.strings,
    required this.onTap,
    this.onAct,
  });

  final ShellNotificationDto note;
  final Strings strings;
  final VoidCallback onTap;

  /// Decides from the row; returns whether the server accepted.
  final Future<bool> Function(String action, {String? comment})? onAct;

  Future<void> _confirm(BuildContext context, String action) async {
    final t = strings;
    final comment = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(
          t(action == 'approve' ? 'approveTitle' : 'actionsReturnTitle'),
        ),
        content: action == 'approve'
            ? Text(t('approveBody'))
            : TextField(
                controller: comment,
                maxLines: 3,
                maxLength: 1000,
                decoration: InputDecoration(
                  labelText: t('actionsReturnComment'),
                ),
              ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: Text(t('cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: Text(t(action == 'approve' ? 'approve' : 'actionsReturn')),
          ),
        ],
      ),
    );
    if (confirmed != true || !context.mounted) return;
    if (action == 'return' && comment.text.trim().length < 3) return;
    final notice = context.read<NoticeCubit>();
    final accepted = await onAct?.call(action, comment: comment.text);
    // A refused decision must never read as a taken one: the row
    // keeps its buttons and the person is told to try again.
    if (accepted == false) notice.show('extrasFailed');
  }

  @override
  Widget build(BuildContext context) => FlowCard(
    onTap: onTap,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsetsDirectional.only(top: 6, end: Tk.s3),
              child: Container(
                width: 8,
                height: 8,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: note.unread ? Palette.info : Tk.transparent,
                ),
              ),
            ),
            Expanded(
              child: Text(
                note.text(strings),
                style: flowText(
                  Tk.tSm,
                  w: note.unread ? FontWeight.w600 : FontWeight.w400,
                  color: note.unread ? Palette.text : Palette.muted,
                  height: 1.5,
                ),
              ),
            ),
          ],
        ),
        if (onAct != null && note.canAct)
          Padding(
            padding: const EdgeInsetsDirectional.only(top: Tk.s3, start: 20),
            child: Row(
              children: [
                if (note.actions.contains('approve'))
                  FilledButton(
                    onPressed: () => _confirm(context, 'approve'),
                    child: Text(strings('approve')),
                  ),
                if (note.actions.contains('return')) ...[
                  const SizedBox(width: Tk.s2),
                  OutlinedButton(
                    onPressed: () => _confirm(context, 'return'),
                    child: Text(strings('actionsReturn')),
                  ),
                ],
              ],
            ),
          ),
      ],
    ),
  );
}
