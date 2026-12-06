import 'package:flow_mobile/core/utils/json.dart';

/// The legacy archive. The server scopes every call to the account's factories.
abstract interface class ArchiveRepository {
  Future<JsonMap> search({String? query, String? siteId});
  Future<JsonMap> item(String id);
  Future<int> autoArchiveDays();
  Future<void> setAutoArchiveDays(int days);
  Future<void> create({required String siteId, required String typeCode, required String title, String? referenceNo, required String docDate, String? notes});
  Future<JsonMap> importZip({required String siteId, required String typeCode, required String docDate, required String filename, required List<int> bytes});
  Future<void> addFile(String id, String filename, List<int> bytes);
  Future<List<int>> download(String fileId);
  Future<void> link(String id, String documentNumber);
  Future<void> unlink(String id, String documentId);
  Future<void> delete(String id);
}
