import 'package:flow_mobile/core/utils/json.dart';

/// One document and the custody tracking around it.
abstract interface class DocumentRepository {
  Future<PayloadDto> get(String id);

  /// Null when the account may not see tracking data for this document.
  Future<PayloadDto?> paper(String id);
  Future<List<dynamic>?> trail(String id);

  /// Approving, with the signature drawn here when the stage needs one. The picture is saved to the
  /// account first, exactly like the web, so the same signature signs every approval after it.
  Future<void> approve(
    String id,
    Object? version, {
    String? signature,
    String? idempotencyKey,
  });
  Future<void> setMySignature(String signature);
  Future<void> forward(String id, String userId);
  Future<void> reassign(String id, Object? version, String userId);
  Future<void> deleteDraft(String id, Object? version);
  Future<void> breakGlass(String id, String reason);
  Future<void> transfer(String id, String userId);

  /// How many people were reminded.
  Future<int> remind(String id);
  Future<void> savePaper(String id, {String? holder, String? location});
  Future<List<int>> attachmentsZip(String id);
  Future<List<dynamic>> attachments(String id);
  Future<void> uploadAttachment(
    String id,
    String fileName,
    List<int> bytes, {
    String? slotKey,
  });
  Future<List<int>> attachmentBytes(String fileId);

  /// The paper on its printed PDF form: full, or inputs-only for pre-printed stock.
  Future<List<int>> pdfFormBytes(String id, String mode);

  /// The paper's place in the tree: the papers it came from and the papers it produced.
  Future<PayloadDto> links(String id);

  /// The picture one stage's approver gave, for the timeline.
  Future<List<int>> signatureBytes(String id, int stepNo, int revision);

  /// Sends it back with a reason, to the writer or to the accounts admin.
  Future<void> returnDocument(
    String id,
    Object? version,
    String comment,
    String to, {
    String? idempotencyKey,
  });

  /// Creates a draft and returns it (id and version). [idempotencyKey] names
  /// this intended paper: a retry with the same key and body replays the
  /// first answer, never a duplicate.
  Future<PayloadDto> create(PayloadDto draft, {String? idempotencyKey});

  /// Submits a draft. [idempotencyKey] names this intended submit: a retry
  /// after a timeout replays the first answer instead of a version conflict.
  Future<void> submit(String id, Object? version, {String? idempotencyKey});
}
