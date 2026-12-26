import 'package:flow_mobile/core/utils/json.dart';

/// The legacy archive. The server scopes every call to the account's factories.
abstract interface class ArchiveRepository {
  Future<JsonMap> search({
    String? query,
    String? siteId,
    String? type,
    String? dateFrom,
    String? dateTo,
    bool mine = false,
    bool? hasFiles,
    String? sort,
  });
  Future<JsonMap> navSources();
  Future<JsonMap> navPapers(
    String integrationId,
    String sourceId, {
    String? query,
    String? type,
    String? from,
    String? to,
  });
  Future<JsonMap> navModules();
  Future<JsonMap> navModuleRecords(
    String integrationId,
    String sourceId, {
    String? query,
  });
  Future<JsonMap> navModuleWrite(
    String integrationId,
    String sourceId,
    Map<String, dynamic> body,
  );
  Future<JsonMap> item(String id);
  Future<int> autoArchiveDays();
  Future<void> setAutoArchiveDays(int days);
  Future<void> create({
    required String siteId,
    required String typeCode,
    required String title,
    String? referenceNo,
    required String docDate,
    String? notes,
  });
  Future<JsonMap> importZip({
    required String siteId,
    required String typeCode,
    required String docDate,
    required String filename,
    required List<int> bytes,
  });
  Future<void> addFile(String id, String filename, List<int> bytes);
  Future<List<int>> download(String fileId);
  Future<void> link(String id, String documentNumber);
  Future<void> unlink(String id, String documentId);
  Future<void> delete(String id);
}
