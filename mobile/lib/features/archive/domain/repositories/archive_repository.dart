import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_record_dto.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_view_dto.dart';

/// The legacy archive. The server scopes every call to the account's
/// factories, and every answer is parsed into its typed DTO here.
abstract interface class ArchiveRepository {
  Future<List<ArchiveRecordDto>> search({
    String? query,
    String? siteId,
    String? type,
    String? dateFrom,
    String? dateTo,
    bool mine = false,
    bool? hasFiles,
    String? sort,
  });
  Future<List<NavisionSourceDto>> navSources();
  Future<NavisionPapersDto> navPapers(
    String integrationId,
    String sourceId, {
    String? query,
    String? type,
    String? from,
    String? to,
  });
  Future<List<NavisionModuleDto>> navModules();
  Future<NavisionRecordsDto> navModuleRecords(
    String integrationId,
    String sourceId, {
    String? query,
  });
  Future<void> navModuleWrite(
    String integrationId,
    String sourceId,
    NavisionWriteDto body,
  );
  Future<ArchiveItemDto> item(String id);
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
  Future<ArchiveImportSummaryDto> importZip({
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
