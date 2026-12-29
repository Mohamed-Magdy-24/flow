import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_page_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_signer_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_approve_button.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_approve_dialog.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_file_actions.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_page_actions.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_return_card.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_return_dialog.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_trail_card.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/paper_eta_panel.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/paper_chat_panel.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/paper_extras_panel.dart';

/// The rest of the loaded paper: actions, linked papers, fields,
/// statuses, files, timeline, trail, return and approve.
class DocumentPagePanels extends StatelessWidget {
  const DocumentPagePanels({super.key, required this.dto, required this.t});

  final DocumentPageDto dto;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final header = dto.header;
    final cards = <Widget>[
      if (dto.showActionsCard) DocumentPageActions(dto: dto, t: t),
      DocumentLinksPanel(
        dto: dto.links,
        t: t,
        onOpen: (id) => context.pushNamed(
          FlowRoute.document.name,
          pathParameters: {FlowRoute.idParameter: id},
        ),
      ),
      DocumentFieldsPanel(dto: dto.fields, t: t),
      if (header.documentId != null)
        PaperExtrasPanel(documentId: '${header.documentId}', t: t),
      if (header.documentId != null && dto.capabilities.etaInvoice)
        PaperEtaPanel(
          documentId: '${header.documentId}',
          canSubmit: dto.capabilities.etaSubmit,
          t: t,
        ),
      DocumentStatusListPanel(dto: dto.statuses, t: t),
      DocumentAttachmentsCard(dto: dto, t: t),
      if (header.documentId != null && dto.actions.chat)
        PaperChatPanel(documentId: '${header.documentId}', t: t),
      DocumentTimelinePanel(
        dto: dto.timeline,
        t: t,
        signature: (stepNo, revision) =>
            context.read<DocumentCubit>().signatureBytes(stepNo, revision),
      ),
      if (dto.trail != null) DocumentTrailCard(trail: dto.trail!, t: t),
      if (dto.actions.returnDocument)
        DocumentReturnCard(
          t: t,
          onReturn: () =>
              showDocumentReturnDialog(context, header: header, t: t),
        ),
      if (dto.actions.approve)
        DocumentApproveButton(
          t: t,
          onApprove: () => showDocumentApproveDialog(
            context,
            header: header,
            t: t,
            loadSigner: () async => DocumentSignerDto.fromMe(
              await context.read<ProfileRepository>().me(),
            ),
          ),
        ),
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [for (final card in cards) PageIn(child: card)],
    );
  }
}

/// The paper's files, with the download and upload actions wired.
class DocumentAttachmentsCard extends StatelessWidget {
  const DocumentAttachmentsCard({super.key, required this.dto, required this.t});

  final DocumentPageDto dto;
  final Strings t;

  @override
  Widget build(BuildContext context) => DocumentAttachmentsPanel(
    items: dto.attachments,
    slots: dto.header.attachmentSlots,
    t: t,
    canUpload: dto.capabilities.upload,
    onDownload: (attachment) =>
        downloadDocumentAttachment(context, attachment),
    onUpload: (slotKey) =>
        uploadDocumentAttachment(context, slotKey: slotKey),
  );
}
