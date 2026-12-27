import 'package:flow_mobile/core/domain/payload_dto.dart';

/// Everything the document page draws: the document, custody data (only for accounts that hold tracking) and the account's capabilities.
class DocumentDetail {
  const DocumentDetail(
    this.doc,
    this.paper,
    this.trail,
    this.canPaper,
    this.eff,
    this.attachments,
    this.links, {
    this.lastRefreshedAt,
    this.staleSince,
  });
  final PayloadDto doc;
  final PayloadDto? paper;
  final List<PayloadDto>? trail;
  final bool canPaper;
  final PayloadDto eff;
  final List<PayloadDto> attachments;

  /// Parents and children in the paper tree; empty when it stands alone.
  final PayloadDto? links;

  /// When this copy was read from the server.
  final DateTime? lastRefreshedAt;

  /// Set when a live refresh has failed since this copy was read:
  /// the page is showing the last known state, not the current one.
  final DateTime? staleSince;

  bool get isStale => staleSince != null;

  DocumentDetail copyWithStaleSince(DateTime? staleSince) => DocumentDetail(
    doc,
    paper,
    trail,
    canPaper,
    eff,
    attachments,
    links,
    lastRefreshedAt: lastRefreshedAt,
    staleSince: staleSince,
  );

  Object? operator [](String key) => eff[key];
}
