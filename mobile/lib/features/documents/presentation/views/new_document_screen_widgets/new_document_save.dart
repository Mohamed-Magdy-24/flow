import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/utils/numerals.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/new_document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_form_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_payload_dto.dart';
import 'package:flow_mobile/features/documents/domain/entities/field_values.dart';

/// Saves the form as a draft, or submits it, and closes the screen
/// with the draft's id. A draft whose submit failed still opens, so
/// nothing is created twice.
Future<void> saveNewDocument(
  BuildContext context, {
  required DocumentTypeDto type,
  required String siteId,
  required String? onBehalfId,
  required String summary,
  required String amountText,
  required String currencyText,
  required bool custody,
  required FieldValues values,
  required bool submit,
  required Future<void> Function() clearAutosave,
  required bool Function() isMounted,
}) async {
  final amount = normalizeNumerals(amountText.trim());
  final notice = context.read<NoticeCubit>();
  final outcome = await context.read<NewDocumentCubit>().save(
    DocumentDraft(
      typeCode: '${type.code}',
      siteId: siteId,
      onBehalfOfId: onBehalfId,
      summary: summary.trim(),
      amount: amount.isEmpty ? null : amount,
      currency: amount.isEmpty ? null : currencyText.trim().toUpperCase(),
      payload: newDocumentFieldPayload(
        fields: type.fields,
        valueOf: (key) => values[key],
      ),
      // His 17.7: the uploader's choice, made here and never edited afterwards.
      custody: type.amountRequired && custody,
    ),
    submit: submit,
  );
  if (outcome == null || !isMounted()) return;
  await clearAutosave();
  if (!isMounted()) return;
  if (outcome.submitFailed) {
    final needs = type.minAttachments;
    if (needs > 0) notice.show('needsAttach', args: {'count': '$needs'});
  }
  // Guarded by isMounted above; the analyzer cannot see through it.
  // ignore: use_build_context_synchronously
  FlowPop.safePop<Object?>(context, outcome.draftId);
}
