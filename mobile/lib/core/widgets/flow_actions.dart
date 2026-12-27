import 'dart:typed_data';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/widgets/ask_fields_dialog.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/collaboration_cubit.dart';

/// Zip of all attachments, shown with files.downloadBulk.
Future<void> downloadZip(
  BuildContext context,
  String docId,
  String number,
) async {
  final docs = context.read<DocumentRepository>();
  final notice = context.read<NoticeCubit>();
  try {
    final bytes = await docs.attachmentsZip(docId);
    try {
      await fp.FilePicker.saveFile(
        fileName: '$number.zip',
        bytes: Uint8List.fromList(bytes),
      );
    } catch (e) {
      debugPrint('best-effort failed: ');
    }
  } catch (e) {
    notice.fail(e);
  }
}

/// Transitional: shows an already localized message. Screens still on the
/// old structure use it until they move to NoticeCubit.
void gToast(BuildContext c, String m) =>
    ScaffoldMessenger.of(c).showSnackBar(SnackBar(content: Text(m)));

/// Announcement (communication.announce).
Future<void> announceSheet(BuildContext context) async {
  final t = context.read<LocaleCubit>().state;
  final collab = context.read<CollaborationCubit>();
  final r = await askFields(
    context,
    t,
    icon: LucideIcons.megaphone,
    title: t('g.announceTitle'),
    labels: [t('g.announceSubject'), t('g.note')],
  );
  if (r == null) return;
  await collab.announce(r[0], r[1]);
}

/// Ask a delegation manager for a delegation (delegations.selfRequest).
Future<void> delegationRequest(BuildContext context) async {
  final t = context.read<LocaleCubit>().state;
  final collab = context.read<CollaborationCubit>();
  final r = await askFields(
    context,
    t,
    icon: LucideIcons.userCheck,
    title: t('g.requestDelegation'),
    body: t('g.requestDelegationBody'),
    labels: [t('g.note')],
  );
  if (r == null) return;
  await collab.requestDelegation(r[0]);
}
