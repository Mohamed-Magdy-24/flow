import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_custody_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_header_dto.dart';

/// Records who holds the paper original and where it is.
/// tracking.paper accounts only; the server enforces it too.
Future<void> showDocumentCustodyDialog(
  BuildContext context, {
  required PaperCustodyDto custody,
  required Strings t,
}) async {
  final cubit = context.read<DocumentCubit>();
  final result = await showDialog<({String holder, String location})>(
    context: context,
    builder: (context) => DocumentCustodyDialog(custody: custody, t: t),
  );
  if (result == null) return;
  await cubit.savePaper(holder: result.holder, location: result.location);
}

/// The custody dialog itself; pops the holder and location as typed.
class DocumentCustodyDialog extends StatelessWidget {
  const DocumentCustodyDialog({
    super.key,
    required this.custody,
    required this.t,
  });

  final PaperCustodyDto custody;
  final Strings t;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (_) => DocumentCustodyCubit(
      holder: custody.holder,
      location: custody.location,
    ),
    child: DocumentCustodyDialogBody(t: t),
  );
}

/// The custody prompt's body; the entry lives in [DocumentCustodyCubit].
class DocumentCustodyDialogBody extends StatelessWidget {
  const DocumentCustodyDialogBody({super.key, required this.t});

  final Strings t;

  @override
  Widget build(BuildContext context) {
    final entry = context.read<DocumentCustodyCubit>();
    return AlertDialog(
      title: Text(t('trackingPaperTitle')),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            FlowField(
              label: t('paperHolder'),
              optional: true,
              initialValue: entry.state.holder,
              onChanged: entry.holderChanged,
              rtlAware: true,
            ),
            const SizedBox(height: Tk.s3),
            FlowField(
              label: t('paperLocation'),
              optional: true,
              initialValue: entry.state.location,
              onChanged: entry.locationChanged,
              rtlAware: true,
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: Text(t('cancel')),
        ),
        FilledButton(
          onPressed: () => Navigator.pop(context, (
            holder: entry.state.holder,
            location: entry.state.location,
          )),
          child: Text(t('save')),
        ),
      ],
    );
  }
}
