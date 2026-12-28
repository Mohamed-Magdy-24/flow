import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/signature_pad.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_header_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_signer_dto.dart';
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
  required Future<DocumentSignerDto> Function() loadSigner,
}) async {
  final cubit = context.read<DocumentCubit>();
  final notice = context.read<NoticeCubit>();
  final onFile = header.signatureOnFile;
  // Fetched once, before the dialog builds: creating the future in
  // build would re-read the profile on every dialog rebuild.
  final signerFuture = onFile ? loadSigner() : null;
  final result = await showDialog<({bool ok, String? drawn})>(
    context: context,
    builder: (context) => DocumentApproveDialog(
      header: header,
      t: t,
      signerFuture: signerFuture,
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
    required this.signerFuture,
    required this.onPickPicture,
  });

  final DocumentHeaderDto header;
  final Strings t;
  final Future<DocumentSignerDto>? signerFuture;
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
      // A bounded width: the signature pad lays out by its constraints,
      // which a dialog's intrinsic sizing cannot ask for. The dialog
      // still clamps this to the screen on a phone.
      content: SizedBox(
        width: Tk.contentMax / 2,
        child: SingleChildScrollView(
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
                DocumentSignatureOnFileText(
                  signerFuture: widget.signerFuture,
                  t: t,
                )
              else ...[
                SignaturePad(
                  t: t,
                  onChanged: (v) => setState(() => _drawn = v),
                ),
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
    required this.signerFuture,
    required this.t,
  });

  final Future<DocumentSignerDto>? signerFuture;
  final Strings t;

  @override
  Widget build(BuildContext context) => FutureBuilder<DocumentSignerDto>(
    future: signerFuture,
    builder: (context, snap) {
      final signer = snap.data;
      if (signer == null) return const FlowLoading(size: 28);
      return Text(
        signer.onFileSentence(t),
        style: flowText(Tk.tSm, height: 1.5),
      );
    },
  );
}
