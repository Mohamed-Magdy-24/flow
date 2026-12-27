import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_detail.dart';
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
    required void Function(PayloadDto capabilities) onCapabilities,
  }) async {
    final me = await _profile.me();
    final eff = PayloadDto.fromDynamic(me.value('effective'));
    onCapabilities(eff);
    final doc = await _docs.get(id);
    PayloadDto? paper;
    List<PayloadDto>? trail;
    // Shown only when the account holds the capability; the server
    // enforces it too.
    if (eff.boolean('tracking')) {
      paper = await _docs.paper(id);
      final rawTrail = await _docs.trail(id);
      trail = rawTrail == null ? null : PayloadDto.listFromDynamic(rawTrail);
    }
    // The panel and the tree are additions to the page: when the server
    // refuses one, the paper still opens and says nothing it cannot
    // back up, instead of showing an empty card.
    List<PayloadDto> attachments = const [];
    PayloadDto? links;
    try {
      attachments = PayloadDto.listFromDynamic(await _docs.attachments(id));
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
      paper,
      // Null means no tracking capability; an empty list would still
      // render the custody card (title only) for those accounts.
      trail,
      eff.boolean('trackingPaper'),
      eff,
      attachments,
      links,
      lastRefreshedAt: _clock(),
    );
  }
}
