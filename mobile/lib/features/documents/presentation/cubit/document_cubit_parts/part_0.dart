part of '../document_cubit.dart';

/// Everything the document page draws: the document, custody data (only for accounts that hold tracking) and the account's capabilities.
class DocumentDetail {
  const DocumentDetail(
    this.doc,
    this.paper,
    this.trail,
    this.canPaper,
    this.eff,
    this.attachments,
    this.links,
  );
  final PayloadDto doc;
  final PayloadDto? paper;
  final List<PayloadDto>? trail;
  final bool canPaper;
  final PayloadDto eff;
  final List<PayloadDto> attachments;

  /// Parents and children in the paper tree; empty when it stands alone.
  final PayloadDto? links;
  Object? operator [](String key) => eff[key];
}
