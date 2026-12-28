import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_detail.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_board_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_actions_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_attachment_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_fields_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_header_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_links_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_timeline_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_trail_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_progress_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_document_dto.dart';

/// Everything the document page prints, parsed once from the loaded
/// detail. Widgets only render these fields and wire callbacks; a
/// field the server left out stays absent, never invented.
class DocumentPageDto {
  const DocumentPageDto({
    required this.header,
    required this.custody,
    required this.actions,
    required this.capabilities,
    required this.board,
    required this.progress,
    required this.links,
    required this.fields,
    required this.statuses,
    required this.attachments,
    required this.timeline,
    required this.trail,
    required this.hasPaper,
    required this.canPaper,
    required this.isStale,
    required this.lastRefreshedAt,
  });

  factory DocumentPageDto.fromDetail(DocumentDetail detail, Strings t) {
    final doc = detail.doc;
    return DocumentPageDto(
      header: DocumentHeaderDto.fromDocument(doc),
      custody: detail.custody ?? const PaperCustodyDto(),
      actions: doc.actions,
      capabilities: detail.capabilities,
      board: CycleGraphBoardDto.fromGraph(graphForDocument(doc), doc, t),
      progress: PaperProgressDto.fromDocument(doc),
      links: detail.links ?? const DocumentLinksDto.empty(),
      fields: DocumentFieldsDto.fromDocument(doc, t),
      statuses: DocumentStatusListDto.fromDocument(doc, t),
      attachments: detail.attachments,
      timeline: DocumentTimelineDto.fromDocument(doc, t),
      trail: detail.trail == null ? null : DocumentTrailDto(detail.trail!),
      hasPaper: detail.hasPaper,
      canPaper: detail.canPaper,
      isStale: detail.isStale,
      lastRefreshedAt: detail.lastRefreshedAt,
    );
  }

  final DocumentHeaderDto header;
  final PaperCustodyDto custody;
  final DocumentActionsDto actions;
  final DocumentCapabilitiesDto capabilities;
  final CycleGraphBoardDto board;
  final PaperProgressDto progress;
  final DocumentLinksDto links;
  final DocumentFieldsDto fields;
  final DocumentStatusListDto statuses;
  final List<DocumentAttachmentDto> attachments;
  final DocumentTimelineDto timeline;

  /// Null when the account does not hold tracking.
  final DocumentTrailDto? trail;
  final bool hasPaper;
  final bool canPaper;
  final bool isStale;
  final DateTime? lastRefreshedAt;

  /// Whether the actions card has anything to show. The card itself
  /// always carries the two PDF prints once shown.
  bool get showActionsCard =>
      capabilities.forward ||
      actions.forward ||
      actions.reassign ||
      actions.delete ||
      capabilities.canDownloadAll ||
      capabilities.transfer ||
      (hasPaper && capabilities.reminders);
}
