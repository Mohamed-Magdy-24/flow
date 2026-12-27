import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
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
class DocumentCustodyDialog extends StatefulWidget {
  const DocumentCustodyDialog({
    super.key,
    required this.custody,
    required this.t,
  });

  final PaperCustodyDto custody;
  final Strings t;

  @override
  State<DocumentCustodyDialog> createState() => _DocumentCustodyDialogState();
}

class _DocumentCustodyDialogState extends State<DocumentCustodyDialog> {
  late final _holder = TextEditingController(text: widget.custody.holder ?? '');
  late final _location = TextEditingController(
    text: widget.custody.location ?? '',
  );

  @override
  void dispose() {
    _holder.dispose();
    _location.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.t;
    return AlertDialog(
      title: Text(t('trackingPaperTitle')),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            FlowField(
              label: t('paperHolder'),
              controller: _holder,
              rtlAware: true,
            ),
            const SizedBox(height: Tk.s3),
            FlowField(
              label: t('paperLocation'),
              controller: _location,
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
            holder: _holder.text,
            location: _location.text,
          )),
          child: Text(t('save')),
        ),
      ],
    );
  }
}
