import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/cubit/text_entry_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_header_dto.dart';

/// The web's rule for a return or a cancel reason: at least 10
/// characters, at most 2000.
bool documentCommentOk(String text) {
  final trimmed = text.trim();
  return trimmed.length >= 10 && trimmed.length <= 2000;
}

/// Sending it back with a reason: to the writer, or to the accounts
/// admin. The reason is required and the same length rule as the web
/// applies, so a paper never comes back with nothing on it.
Future<void> showDocumentReturnDialog(
  BuildContext context, {
  required DocumentHeaderDto header,
  required Strings t,
}) async {
  final cubit = context.read<DocumentCubit>();
  final result = await showDialog<({String to, String comment})>(
    context: context,
    builder: (context) => DocumentReturnDialog(t: t),
  );
  if (result == null) return;
  await cubit.returnDocument(header.version, result.comment, result.to);
}

/// The return dialog itself; pops who it goes to and the reason.
class DocumentReturnDialog extends StatelessWidget {
  const DocumentReturnDialog({super.key, required this.t});

  final Strings t;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (_) => TextEntryCubit(),
    child: DocumentReturnDialogBody(t: t),
  );
}

/// The return prompt's body; the reason lives in [TextEntryCubit] and
/// the send actions enable only once it passes the length rule.
class DocumentReturnDialogBody extends StatelessWidget {
  const DocumentReturnDialogBody({super.key, required this.t});

  final Strings t;

  @override
  Widget build(BuildContext context) {
    return BlocSelector<TextEntryCubit, String, String>(
      selector: (state) => state,
      builder: (context, comment) {
        final ok = documentCommentOk(comment);
        return AlertDialog(
          title: Text(t('actionsReturnTitle')),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  t('actionsReturnBody'),
                  style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
                ),
                const SizedBox(height: Tk.s3),
                FlowField(
                  label: t('actionsReturnComment'),
                  required: true,
                  hint: t('actionsReturnHint'),
                  initialValue: comment,
                  maxLines: 4,
                  rtlAware: true,
                  onChanged: context.read<TextEntryCubit>().changed,
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: Text(t('cancel')),
            ),
            TextButton(
              onPressed: ok
                  ? () => Navigator.pop(context, (
                      to: 'creator',
                      comment: comment.trim(),
                    ))
                  : null,
              child: Text(t('actionsReturnToWriter')),
            ),
            FilledButton(
              onPressed: ok
                  ? () => Navigator.pop(context, (
                      to: 'accounts_admin',
                      comment: comment.trim(),
                    ))
                  : null,
              child: Text(t('actionsSendToAdmin')),
            ),
          ],
        );
      },
    );
  }
}
