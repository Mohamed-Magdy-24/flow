import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_header_dto.dart';

/// Hands the paper to another person.
Future<void> forwardDocument(BuildContext context, Strings t) async {
  final cubit = context.read<DocumentCubit>();
  final id = await pickPerson(context, title: t('g.forwardTitle'));
  if (id == null) return;
  await cubit.forward(id);
}

/// Moves the current stage to another person.
Future<void> reassignDocument(
  BuildContext context,
  Strings t,
  DocumentHeaderDto header,
) async {
  final cubit = context.read<DocumentCubit>();
  final id = await pickPerson(context, title: t('g.reassignTitle'));
  if (id == null) return;
  await cubit.reassign(header.version, id);
}

/// Hands the paper original to another person.
Future<void> transferDocument(BuildContext context, Strings t) async {
  final cubit = context.read<DocumentCubit>();
  final id = await pickPerson(context, title: t('g.transferTitle'));
  if (id == null) return;
  await cubit.transfer(id);
}

/// Deletes the draft, after the same confirmation as the web, and
/// closes the page when it went through.
Future<void> deleteDocumentDraft(
  BuildContext context,
  Strings t,
  DocumentHeaderDto header,
) async {
  final cubit = context.read<DocumentCubit>();
  if (!await confirmDialog(
    context,
    t,
    icon: LucideIcons.trash2,
    title: t('g.deleteTitle'),
    body: t('g.deleteBody'),
    danger: true,
  )) {
    return;
  }
  if (await cubit.deleteDraft(header.version) && context.mounted) {
    FlowPop.safePop<Object?>(context);
  }
}

/// Emergency access, with the required logged reason.
Future<void> breakDocumentGlass(BuildContext context, Strings t) async {
  final cubit = context.read<DocumentCubit>();
  final reason = await askFields(
    context,
    t,
    icon: LucideIcons.triangleAlert,
    title: t('g.glassTitle'),
    body: t('g.glassBody'),
    labels: ['${t('g.reason')} (${t('g.reasonHint')})'],
    minLen: 10,
  );
  if (reason == null) return;
  await cubit.breakGlass(reason[0]);
}
