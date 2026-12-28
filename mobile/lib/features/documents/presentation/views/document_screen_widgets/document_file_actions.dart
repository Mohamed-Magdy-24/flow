import 'dart:typed_data';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_attachment_dto.dart';

/// Adds one file to the paper, into [slotKey] when the type asks
/// for that slot.
Future<void> uploadDocumentAttachment(
  BuildContext context, {
  String? slotKey,
}) async {
  final cubit = context.read<DocumentCubit>();
  final notice = context.read<NoticeCubit>();
  fp.PlatformFile? file;
  try {
    file = await fp.FilePicker.pickFile();
  } catch (_) {
    notice.show('attachments.pickerUnavailable');
    return;
  }
  if (file == null) return; // Nothing chosen: that is a cancel.
  await cubit.uploadAttachment(
    file.name,
    await file.readAsBytes(),
    slotKey: slotKey,
  );
}

/// Downloads one attached file and offers it to the save dialog.
Future<void> downloadDocumentAttachment(
  BuildContext context,
  DocumentAttachmentDto attachment,
) async {
  final cubit = context.read<DocumentCubit>();
  final notice = context.read<NoticeCubit>();
  final bytes = await cubit.attachmentBytes('${attachment.id}');
  if (bytes == null) return;
  try {
    await fp.FilePicker.saveFile(
      fileName: '${attachment.rawFileName}',
      bytes: Uint8List.fromList(bytes),
    );
  } catch (_) {
    // No save dialog on this platform: say so, never let the person
    // believe the file landed on the device.
    notice.show('extrasFailed');
  }
}

/// Downloads the paper's PDF form and offers it to the save dialog.
Future<void> downloadDocumentPdfForm(
  BuildContext context,
  String mode,
  String number,
) async {
  final notice = context.read<NoticeCubit>();
  final bytes = await context.read<DocumentCubit>().pdfFormBytes(mode);
  if (bytes == null) return;
  try {
    await fp.FilePicker.saveFile(
      fileName: '$number-$mode.pdf',
      bytes: Uint8List.fromList(bytes),
    );
  } catch (_) {
    // No save dialog on this platform: say so, never let the person
    // believe the file landed on the device.
    notice.show('extrasFailed');
  }
}
