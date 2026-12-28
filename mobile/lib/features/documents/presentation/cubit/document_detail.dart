import 'package:flow_mobile/features/documents/presentation/dtos/document_actions_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_attachment_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_header_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_links_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_trail_dto.dart';

/// Everything the document page draws: the document, custody data
/// (only for accounts that hold tracking) and the account's
/// capabilities. The document record is typed at the boundary and
/// the page DTOs parse their labels from it, in the reader's
/// language; everything around it is already typed too.
class DocumentDetail {
  const DocumentDetail(
    this.doc,
    this.custody,
    this.trail,
    this.canPaper,
    this.capabilities,
    this.attachments,
    this.links, {
    this.lastRefreshedAt,
    this.staleSince,
  });
  final DocumentRecordDto doc;

  /// Custody of the printed paper; null when the account may not see
  /// tracking data for this document.
  final PaperCustodyDto? custody;

  /// Null means no tracking capability; an empty list would still
  /// render the custody card (title only) for those accounts.
  final List<DocumentTrailEntryDto>? trail;
  final bool canPaper;
  final DocumentCapabilitiesDto capabilities;
  final List<DocumentAttachmentDto> attachments;

  /// Parents and children in the paper tree; empty when it stands alone.
  final DocumentLinksDto? links;

  /// When this copy was read from the server.
  final DateTime? lastRefreshedAt;

  /// Set when a live refresh has failed since this copy was read:
  /// the page is showing the last known state, not the current one.
  final DateTime? staleSince;

  bool get isStale => staleSince != null;
  bool get hasPaper => custody != null;

  /// Optimistic decision (#27): the copy shown the moment approve/return
  /// is sent, before the server answers. Only what the action guarantees
  /// is patched — the decision buttons go, a quorum vote counts, and a
  /// return names its deterministic status. Approve never guesses the
  /// next stage or the terminal state (a branch may skip stages; the
  /// last stage may end at purchasing). The caller keeps this copy and
  /// restores it whole on failure; the server remains the truth.
  DocumentDetail optimistic(String action, {String? to}) {
    final required = doc.quorum.required ?? 1;
    final approved = doc.quorum.approved ?? 0;
    final patched = doc.copyWith(
      actions: doc.actions.withoutDecision(),
      quorum: action == 'approve' && approved + 1 < required
          ? doc.quorum.copyWith(approved: approved + 1)
          : null,
      status: action == 'return' && to != null
          ? (to == 'accounts_admin' ? 'RETURNED_TO_ADMIN' : 'RETURNED')
          : null,
      clearCurrentStep: action == 'return' && to != null,
    );
    return DocumentDetail(
      patched,
      custody,
      trail,
      canPaper,
      capabilities,
      attachments,
      links,
      lastRefreshedAt: lastRefreshedAt,
      staleSince: staleSince,
    );
  }

  DocumentDetail copyWithStaleSince(DateTime? staleSince) => DocumentDetail(
    doc,
    custody,
    trail,
    canPaper,
    capabilities,
    attachments,
    links,
    lastRefreshedAt: lastRefreshedAt,
    staleSince: staleSince,
  );
}
