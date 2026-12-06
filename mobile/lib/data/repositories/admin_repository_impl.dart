import '../../core/api_paths.dart';
import '../../domain/json.dart';
import '../../domain/repositories/admin_repository.dart';
import '../api_client.dart';

class AdminRepositoryImpl implements AdminRepository {
  const AdminRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<List<JsonMap>> documentTypes() async => (await _api.getMap(ApiPaths.adminDocumentTypes)).list('items');

  @override
  Future<void> createDocumentType(JsonMap definition) async {
    await _api.postMap(ApiPaths.adminDocumentTypes, definition);
  }

  @override
  Future<void> updateDocumentType(String id, JsonMap definition) => _api.put(ApiPaths.adminDocumentType(id), definition);
}
