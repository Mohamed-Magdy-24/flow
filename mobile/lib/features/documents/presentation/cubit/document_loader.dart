import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_detail.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_actions_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_attachment_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_header_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_links_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_trail_dto.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';

/// One read of everything the document page draws: the document, the
/// custody data (only for accounts that hold tracking) and the
/// account's capabilities.
class DocumentLoader {
  const DocumentLoader({
    required this._docs,
    required this._profile,
    required this.id,
    required this._clock,
  });

  final DocumentRepository _docs;
  final ProfileRepository _profile;
  final String id;
  final DateTime Function() _clock;

  /// The account's capabilities, known as soon as the profile has
  /// loaded, even when the document itself is refused. Reported
  /// through [onCapabilities] before the document read, as before.
  Future<DocumentDetail> read({
    required void Function(DocumentCapabilitiesDto capabilities) onCapabilities,
  }) async {
    final me = await _profile.me();
    final capabilities = DocumentCapabilitiesDto.fromMe(me);
    onCapabilities(capabilities);
    final doc = await _docs.get(id);
    PaperCustodyDto? custody;
    List<DocumentTrailEntryDto>? trail;
    // Shown only when the account holds the capability; the server
    // enforces it too.
    if (capabilities.tracking) {
      custody = await _docs.paper(id);
      trail = await _docs.trail(id);
    }
    // The panel and the tree are additions to the page: when the server
    // refuses one, the paper still opens and says nothing it cannot
    // back up, instead of showing an empty card.
    List<DocumentAttachmentDto> attachments = const [];
    DocumentLinksDto? links;
    try {
      attachments = await _docs.attachments(id);
    } catch (e, st) {
      FlowErrorLog.swallowed('document:attachments', e, st);
      attachments = const [];
    }
    try {
      links = await _docs.links(id);
    } catch (e, st) {
      FlowErrorLog.swallowed('document:links', e, st);
      links = null;
    }
    return DocumentDetail(
      doc,
      custody,
      trail,
      capabilities.trackingPaper,
      capabilities,
      attachments,
      links,
      lastRefreshedAt: _clock(),
    );
  }
}
