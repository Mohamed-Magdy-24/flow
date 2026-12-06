import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/core/network/api_client.dart';

class DocumentRepositoryImpl implements DocumentRepository {
  const DocumentRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<JsonMap> get(String id) => _api.getMap(ApiPaths.document(id));

  @override
  Future<JsonMap?> paper(String id) async {
    try {
      return await _api.getMap(ApiPaths.trackingPaper(id));
    } on ApiException {
      return null;
    }
  }

  @override
  Future<List<dynamic>?> trail(String id) async {
    try {
      return (await _api.getMap(ApiPaths.trackingTrail(id)))['events'] as List<dynamic>;
    } on ApiException {
      return null;
    }
  }

  @override
  Future<void> approve(String id, Object? version) => _api.post(ApiPaths.documentAction(id, 'approve'), {'version': version});

  @override
  Future<void> forward(String id, String userId) => _api.post(ApiPaths.documentAction(id, 'forward'), {'userId': userId});

  @override
  Future<void> reassign(String id, Object? version, String userId) => _api.post(ApiPaths.documentAction(id, 'reassign'), {'version': version, 'userId': userId});

  @override
  Future<void> deleteDraft(String id, Object? version) => _api.delete(ApiPaths.documentDelete(id, version));

  @override
  Future<void> breakGlass(String id, String reason) async {
    await _api.postMap(ApiPaths.documentAction(id, 'break-glass'), {'reason': reason});
  }

  @override
  Future<void> transfer(String id, String userId) => _api.post(ApiPaths.trackingAction(id, 'transfer'), {'userId': userId});

  @override
  Future<int> remind(String id) async => ((await _api.postMap(ApiPaths.trackingAction(id, 'remind'), {}))['sent'] as num?)?.toInt() ?? 0;

  @override
  Future<void> savePaper(String id, {String? holder, String? location}) => _api.put(ApiPaths.trackingPaper(id), {'holder': holder, 'location': location});

  @override
  Future<List<int>> attachmentsZip(String id) => _api.download(ApiPaths.attachmentsZip(id));

  @override
  Future<JsonMap> create(JsonMap draft) => _api.postMap(ApiPaths.documents, draft);

  @override
  Future<void> submit(String id, Object? version) => _api.post(ApiPaths.documentSubmit(id), {'version': version});
}
