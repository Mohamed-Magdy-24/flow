import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/signature_pad.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_header_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_signature_picker.dart';

/// Approving: a stage that requires a signature will not accept one
/// that was not drawn, so the pad comes up and the approve button
/// stays disabled until something is on it. A signature drawn here
/// is saved to the account first, like the web, and signs every
/// approval after this one.
Future<void> showDocumentApproveDialog(
  BuildContext context, {
  required DocumentHeaderDto header,
  required Strings t,
  required Future<PayloadDto> Function() loadMe,
}) async {
  final cubit = context.read<DocumentCubit>();
  final notice = context.read<NoticeCubit>();
  final onFile = header.signatureOnFile;
  // Fetched once, before the dialog builds: creating the future in
  // build would re-read the profile on every dialog rebuild.
  final meFuture = onFile ? loadMe() : null;
  final result = await showDialog<({bool ok, String? drawn})>(
    context: context,
    builder: (context) => DocumentApproveDialog(
      header: header,
      t: t,
      meFuture: meFuture,
      onPickPicture: () => pickSignaturePicture(context, notice),
    ),
  );
  if (result == null || !result.ok) return;
  await cubit.approve(header.version, signature: onFile ? null : result.drawn);
}

/// The approve dialog itself; pops whether it was approved and the
/// drawn signature, if any.
class DocumentApproveDialog extends StatefulWidget {
  const DocumentApproveDialog({
    super.key,
    required this.header,
    required this.t,
    required this.meFuture,
    required this.onPickPicture,
  });

  final DocumentHeaderDto header;
  final Strings t;
  final Future<PayloadDto>? meFuture;
  final Future<String?> Function() onPickPicture;

  @override
  State<DocumentApproveDialog> createState() => _DocumentApproveDialogState();
}

class _DocumentApproveDialogState extends State<DocumentApproveDialog> {
  String? _drawn;

  @override
  Widget build(BuildContext context) {
    final t = widget.t;
    final onFile = widget.header.signatureOnFile;
    final required = widget.header.signatureRequired;
    return AlertDialog(
      title: Text(t('actionsApproveTitle')),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              required && !onFile
                  ? t('actionsApproveNeedsSignature')
                  : t('actionsApproveBody'),
              style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
            ),
            const SizedBox(height: Tk.s3),
            if (onFile)
              DocumentSignatureOnFileText(meFuture: widget.meFuture, t: t)
            else ...[
              SignaturePad(t: t, onChanged: (v) => setState(() => _drawn = v)),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: TextButton.icon(
                  onPressed: () async {
                    final bytes = await widget.onPickPicture();
                    if (bytes != null && mounted) {
                      setState(() => _drawn = bytes);
                    }
                  },
                  icon: const Icon(LucideIcons.upload, size: 16),
                  label: Text(t('actionsSignatureUpload')),
                ),
              ),
            ],
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context, (ok: false, drawn: null)),
          child: Text(t('cancel')),
        ),
        FilledButton(
          onPressed: required && !onFile && _drawn == null
              ? null
              : () => Navigator.pop(context, (ok: true, drawn: _drawn)),
          child: Text(t('actionsApprove')),
        ),
      ],
    );
  }
}

/// The sentence names the person and their Flow ID, so it is filled
/// from the account rather than printed with placeholders showing.
class DocumentSignatureOnFileText extends StatelessWidget {
  const DocumentSignatureOnFileText({
    super.key,
    required this.meFuture,
    required this.t,
  });

  final Future<PayloadDto>? meFuture;
  final Strings t;

  @override
  Widget build(BuildContext context) => FutureBuilder<PayloadDto>(
    future: meFuture,
    builder: (context, snap) {
      final me = snap.data;
      if (me == null) return const FlowLoading(size: 28);
      final name = '${me.value('fullName') ?? ''}';
      final id = '${me.value('publicId') ?? ''}';
      return Text(
        t('actionsSignatureOnFile')
            .replaceAll('{name}', name)
            .replaceAll('{id}', id),
        style: flowText(Tk.tSm, height: 1.5),
      );
    },
  );
}
