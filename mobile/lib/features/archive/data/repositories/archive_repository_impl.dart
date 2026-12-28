import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_record_dto.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_view_dto.dart';
import 'package:flow_mobile/core/network/api_client.dart';

class ArchiveRepositoryImpl implements ArchiveRepository {
  const ArchiveRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<List<ArchiveRecordDto>> search({
    String? query,
    String? siteId,
    String? type,
    String? dateFrom,
    String? dateTo,
    bool mine = false,
    bool? hasFiles,
    String? sort,
  }) async => [
    for (final record in (await _api.getDto(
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
    )).list('items'))
      ArchiveRecordDto.fromPayload(record),
  ];

  @override
  Future<List<NavisionSourceDto>> navSources() async => [
    for (final source in (await _api.getDto(
      ApiPaths.navArchiveSources,
    )).list('items'))
      NavisionSourceDto.fromPayload(source),
  ];

  @override
  Future<NavisionPapersDto> navPapers(
    String integrationId,
    String sourceId, {
    String? query,
    String? type,
    String? from,
    String? to,
  }) async => NavisionPapersDto.fromPayload(
    await _api.getDto(
      ApiPaths.navArchivePapers(
        integrationId,
        sourceId,
        query: query,
        type: type,
        from: from,
        to: to,
      ),
    ),
  );

  @override
  Future<List<NavisionModuleDto>> navModules() async => [
    for (final module in (await _api.getDto(ApiPaths.navModules)).list('items'))
      NavisionModuleDto.fromPayload(module),
  ];

  @override
  Future<NavisionRecordsDto> navModuleRecords(
    String integrationId,
    String sourceId, {
    String? query,
  }) async => NavisionRecordsDto.fromPayload(
    await _api.getDto(
      ApiPaths.navModuleRecords(integrationId, sourceId, query: query),
    ),
  );

  @override
  Future<void> navModuleWrite(
    String integrationId,
    String sourceId,
    NavisionWriteDto body,
  ) async {
    await _api.postDto(
      ApiPaths.navModuleRecords(integrationId, sourceId),
      body.toPayload(),
    );
  }

  @override
  Future<ArchiveItemDto> item(String id) async =>
      ArchiveItemDto.fromPayload(await _api.getDto(ApiPaths.archiveItem(id)));

  @override
  Future<int> autoArchiveDays() async {
    final days = (await _api.getDto(ApiPaths.archivePolicy))
        .number('autoArchiveDays')
        ?.toInt();
    // The server contract always sends the number; a missing one is a
    // failure the caller shows, never a rule invented here.
    return days!;
  }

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
    await _api.postDto(ApiPaths.archiveItems, {
      'siteId': siteId,
      'typeCode': typeCode,
      'title': title,
      'referenceNo': ?referenceNo,
      'docDate': docDate,
      'notes': ?notes,
    });
  }

  @override
  Future<ArchiveImportSummaryDto> importZip({
    required String siteId,
    required String typeCode,
    required String docDate,
    required String filename,
    required List<int> bytes,
  }) async => ArchiveImportSummaryDto.fromPayload(
    await _api.uploadDto(
      ApiPaths.archiveImport,
      filename,
      bytes,
      fields: {'siteId': siteId, 'typeCode': typeCode, 'docDate': docDate},
    ),
  );

  @override
  Future<void> addFile(String id, String filename, List<int> bytes) async {
    await _api.uploadDto(ApiPaths.archiveItemFiles(id), filename, bytes);
  }

  @override
  Future<List<int>> download(String fileId) =>
      _api.download(ApiPaths.archiveFileDownload(fileId));

  @override
  Future<void> link(String id, String documentNumber) async {
    await _api.postDto(ApiPaths.archiveItemLinks(id), {
      'documentNumber': documentNumber,
    });
  }

  @override
  Future<void> unlink(String id, String documentId) =>
      _api.delete(ApiPaths.archiveItemLink(id, documentId));

  @override
  Future<void> delete(String id) => _api.delete(ApiPaths.archiveItem(id));
}
