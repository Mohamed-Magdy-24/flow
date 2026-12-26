import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/core/network/api_client.dart';

class ArchiveRepositoryImpl implements ArchiveRepository {
  const ArchiveRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<JsonMap> search({
    String? query,
    String? siteId,
    String? type,
    String? dateFrom,
    String? dateTo,
    bool mine = false,
    bool? hasFiles,
    String? sort,
  }) => _api.getMap(
    ApiPaths.archiveSearch(
      query: query,
      siteId: siteId,
      type: type,
      dateFrom: dateFrom,
      dateTo: dateTo,
      mine: mine,
      hasFiles: hasFiles,
      sort: sort,
    ),
  );

  @override
  Future<JsonMap> navSources() => _api.getMap(ApiPaths.navArchiveSources);

  @override
  Future<JsonMap> navPapers(
    String integrationId,
    String sourceId, {
    String? query,
    String? type,
    String? from,
    String? to,
  }) => _api.getMap(
    ApiPaths.navArchivePapers(
      integrationId,
      sourceId,
      query: query,
      type: type,
      from: from,
      to: to,
    ),
  );

  @override
  Future<JsonMap> navModules() => _api.getMap(ApiPaths.navModules);

  @override
  Future<JsonMap> navModuleRecords(
    String integrationId,
    String sourceId, {
    String? query,
  }) => _api.getMap(
    ApiPaths.navModuleRecords(integrationId, sourceId, query: query),
  );

  @override
  Future<JsonMap> navModuleWrite(
    String integrationId,
    String sourceId,
    Map<String, dynamic> body,
  ) => _api.postMap(ApiPaths.navModuleRecords(integrationId, sourceId), body);

  @override
  Future<JsonMap> item(String id) => _api.getMap(ApiPaths.archiveItem(id));

  @override
  Future<int> autoArchiveDays() async =>
      ((await _api.getMap(ApiPaths.archivePolicy))['autoArchiveDays'] as num)
          .toInt();

  @override
  Future<void> setAutoArchiveDays(int days) =>
      _api.put(ApiPaths.archivePolicy, {'autoArchiveDays': days});

  @override
  Future<void> create({
    required String siteId,
    required String typeCode,
    required String title,
    String? referenceNo,
    required String docDate,
    String? notes,
  }) async {
    await _api.postMap(ApiPaths.archiveItems, {
      'siteId': siteId,
      'typeCode': typeCode,
      'title': title,
      'referenceNo': ?referenceNo,
      'docDate': docDate,
      'notes': ?notes,
    });
  }

  @override
  Future<JsonMap> importZip({
    required String siteId,
    required String typeCode,
    required String docDate,
    required String filename,
    required List<int> bytes,
  }) => _api.uploadMap(
    ApiPaths.archiveImport,
    filename,
    bytes,
    fields: {'siteId': siteId, 'typeCode': typeCode, 'docDate': docDate},
  );

  @override
  Future<void> addFile(String id, String filename, List<int> bytes) async {
    await _api.uploadMap(ApiPaths.archiveItemFiles(id), filename, bytes);
  }

  @override
  Future<List<int>> download(String fileId) =>
      _api.download(ApiPaths.archiveFileDownload(fileId));

  @override
  Future<void> link(String id, String documentNumber) async {
    await _api.postMap(ApiPaths.archiveItemLinks(id), {
      'documentNumber': documentNumber,
    });
  }

  @override
  Future<void> unlink(String id, String documentId) =>
      _api.delete(ApiPaths.archiveItemLink(id, documentId));

  @override
  Future<void> delete(String id) => _api.delete(ApiPaths.archiveItem(id));
}
