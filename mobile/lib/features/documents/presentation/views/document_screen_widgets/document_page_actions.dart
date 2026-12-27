import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_page_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_actions_card.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_file_actions.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_people_actions.dart';

/// The actions card with its callbacks wired to the cubit.
class DocumentPageActions extends StatelessWidget {
  const DocumentPageActions({super.key, required this.dto, required this.t});

  final DocumentPageDto dto;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final header = dto.header;
    return DocumentActionsCard(
      dto: dto,
      t: t,
      onForward: () => forwardDocument(context, t),
      onReassign: () => reassignDocument(context, t, header),
      onDownloadAll: () => downloadZip(
        context,
        context.read<DocumentCubit>().id,
        header.numberLabel,
      ),
      onTransfer: () => transferDocument(context, t),
      onRemind: context.read<DocumentCubit>().remind,
      onPrintFull: () =>
          downloadDocumentPdfForm(context, 'full', header.downloadName),
      onPrintInputs: () =>
          downloadDocumentPdfForm(context, 'inputs', header.downloadName),
      onDeleteDraft: () => deleteDocumentDraft(context, t, header),
    );
  }
}
