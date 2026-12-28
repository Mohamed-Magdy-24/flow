import 'dart:convert';

import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/pending_changes/data/dtos/pending_change_dto.dart';
import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/config_transfer_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/csv_import_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_dtos.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/paper_permissions_dto.dart';

/// The admin repository's transfer surface (#34): configuration
/// export/import/history and per-person paper rights, through the
/// same endpoints the web settings screens use. The server stays the
/// truth; a widening write answers as a pending outcome.
class AdminTransferGateway {
  const AdminTransferGateway(this._api);
  final ApiClient _api;

  Future<List<int>> exportConfiguration() =>
      _api.download(ApiPaths.configurationExport);

  /// [fileText] is the picked file exactly as read; it is decoded
  /// here so no raw JSON rides through the presentation layer. A file
  /// that is not JSON throws [FormatException] before any call.
  Future<ConfigTransferReportDto> importConfiguration(
    String fileText, {
    required bool dryRun,
  }) async {
    final file = jsonDecode(fileText);
    return ConfigTransferReportDto.fromPayload(
      SettingsPayload(
        await _api.postDto(ApiPaths.configurationImport, {
          'file': file,
          'dryRun': dryRun,
        }),
      ),
    );
  }

  Future<List<ConfigTransferRowDto>> configurationTransfers() async => [
    for (final row in (await _api.getDto(
      ApiPaths.configurationTransfers,
    )).list('items'))
      ConfigTransferRowDto.fromPayload(SettingsPayload(row)),
  ];

  Future<PaperPermissionsOverviewDto> paperPermissions() async =>
      PaperPermissionsOverviewDto.fromPayload(
        SettingsPayload(await _api.getDto(ApiPaths.paperPermissions)),
      );

  Future<PendingOutcome?> savePaperPermissions(
    String userId,
    List<PaperGrantDto> grants,
  ) async => PendingChangeDto.outcome(
    await _api.putDto(ApiPaths.paperPermissionsOf(userId), {
      'grants': [for (final grant in grants) grant.toPayload()],
    }),
  );

  /// Spreadsheet/PDF import (#60) rides with the other file transfers.
  Future<CsvImportReportDto> csvImport({
    required String kind,
    String? csv,
    String? xlsxBase64,
    String? pdfBase64,
    required bool dryRun,
    String? idempotencyKey,
  }) async => CsvImportReportDto.fromPayload(
    SettingsPayload(
      await _api.postDto(ApiPaths.csvImport, {
        'kind': kind,
        if (pdfBase64 != null)
          'pdfBase64': pdfBase64
        else if (xlsxBase64 != null)
          'xlsxBase64': xlsxBase64
        else
          'csv': csv,
        'dryRun': dryRun,
      }, idempotencyKey: idempotencyKey),
    ),
  );

  Future<List<SiteDto>> sites() async =>
      (await _api.getDto(ApiPaths.sites))
          .list('items')
          .map(SiteDto.fromJson)
          .toList();

  Future<void> createSite(LocationDraftDto site) async {
    await _api.postDto(ApiPaths.sites, site.createPayload);
  }

  Future<void> updateSite(String id, LocationDraftDto site) =>
      _api.patch(ApiPaths.site(id), site.updatePayload);
}
