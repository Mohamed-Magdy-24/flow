import 'package:flow_mobile/core/utils/json.dart';

/// One document and the custody tracking around it.
abstract interface class DocumentRepository {
  Future<JsonMap> get(String id);

  /// Null when the account may not see tracking data for this document.
  Future<JsonMap?> paper(String id);
  Future<List<dynamic>?> trail(String id);

  Future<void> approve(String id, Object? version);
  Future<void> forward(String id, String userId);
  Future<void> reassign(String id, Object? version, String userId);
  Future<void> deleteDraft(String id, Object? version);
  Future<void> breakGlass(String id, String reason);
  Future<void> transfer(String id, String userId);

  /// How many people were reminded.
  Future<int> remind(String id);
  Future<void> savePaper(String id, {String? holder, String? location});
  Future<List<int>> attachmentsZip(String id);

  /// Creates a draft and returns it (id and version).
  Future<JsonMap> create(JsonMap draft);
  Future<void> submit(String id, Object? version);
}
