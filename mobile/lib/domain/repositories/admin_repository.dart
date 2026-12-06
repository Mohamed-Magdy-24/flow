import '../json.dart';

/// Administration: document types today; users, factories and access follow.
abstract interface class AdminRepository {
  Future<List<JsonMap>> documentTypes();
  Future<void> createDocumentType(JsonMap definition);
  Future<void> updateDocumentType(String id, JsonMap definition);
}
