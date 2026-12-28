import 'package:flow_mobile/features/documents/presentation/dtos/document_actions_dto.dart';

/// The Approve/Return intent a notification button carried into the
/// paper (#36). It only names what the person tapped on the shade;
/// landing opens the same confirm dialog the page's own button opens,
/// and the dialog, signature and server version checks still decide.
/// The intent by itself never approves or returns anything.
enum DocumentNotifyIntent {
  approve,
  returnPaper;

  /// Only the two known actions are honoured; anything else a payload
  /// claims is no intent at all.
  static DocumentNotifyIntent? parse(Object? value) => switch (value) {
    'approve' => DocumentNotifyIntent.approve,
    'return' => DocumentNotifyIntent.returnPaper,
    _ => null,
  };
}

/// What landing with an intent does once the paper read has settled.
enum DocumentNotifyOutcome { approve, returnPaper, stale }

/// Opens that decision's confirm dialog when the freshly read paper
/// still offers this person that action. Anything else is stale —
/// already decided, moved on, not theirs to decide, refused, or only
/// a cached copy could be read ([fresh] false), so the offer cannot
/// be trusted as current. A stale intent decides nothing and is
/// reported to the person instead.
DocumentNotifyOutcome decideDocumentNotifyIntent(
  DocumentNotifyIntent intent, {
  required DocumentActionsDto? offered,
  required bool fresh,
}) {
  if (!fresh || offered == null) return DocumentNotifyOutcome.stale;
  final stillOffered = switch (intent) {
    DocumentNotifyIntent.approve => offered.approve,
    DocumentNotifyIntent.returnPaper => offered.returnDocument,
  };
  if (!stillOffered) return DocumentNotifyOutcome.stale;
  return switch (intent) {
    DocumentNotifyIntent.approve => DocumentNotifyOutcome.approve,
    DocumentNotifyIntent.returnPaper => DocumentNotifyOutcome.returnPaper,
  };
}
