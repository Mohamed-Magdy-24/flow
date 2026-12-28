import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/pending_changes/data/dtos/pending_change_dto.dart';
import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/eta_settings_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/eta_tax_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/role_draft_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/roles_admin_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_dtos.dart';

/// The admin repository's catalogue surface: document types, position
/// roles and a
/// factory's ETA identity and tax rates, through the same endpoints
/// the web settings screens use. A role write that widens access
/// answers as a pending outcome; the ETA secret only ever travels
/// in, never back out.
class AdminCatalogGateway {
  const AdminCatalogGateway(this._api);
  final ApiClient _api;

  /// The transport, for the repository that inherits this surface.
  ApiClient get api => _api;

  Future<List<DocTypeDefinitionDto>> documentTypes() async => [
    for (final row in (await _api.getDto(
      ApiPaths.adminDocumentTypes,
    )).list('items'))
      DocTypeDefinitionDto.fromPayload(SettingsPayload(row)),
  ];

  Future<void> createDocumentType(DocTypeSaveDto definition) async {
    await _api.postDto(ApiPaths.adminDocumentTypes, definition.toJson());
  }

  Future<void> updateDocumentType(String id, DocTypeSaveDto definition) =>
      _api.put(ApiPaths.adminDocumentType(id), definition.toJson());

  Future<TemplateFieldsDto> uploadPdfTemplate(
    String id,
    String filename,
    List<int> bytes,
  ) async => TemplateFieldsDto.fromPayload(
    SettingsPayload(
      await _api.uploadDto(ApiPaths.adminPdfTemplate(id), filename, bytes),
    ),
  );

  Future<List<RoleRecordDto>> roles() async => [
    for (final row in (await _api.getDto(ApiPaths.roles)).list('items'))
      RoleRecordDto.fromPayload(SettingsPayload(row)),
  ];

  Future<PendingOutcome?> createRole(RoleDraftDto draft) async =>
      PendingChangeDto.outcome(
        await _api.postDto(ApiPaths.roles, draft.createPayload),
      );

  Future<PendingOutcome?> updateRole(RoleDraftDto draft) async =>
      PendingChangeDto.outcome(
        await _api.putDto(ApiPaths.role(draft.code), draft.updatePayload),
      );

  Future<EtaProfileDto> etaProfile(String siteId) async =>
      EtaProfileDto.fromPayload(
        SettingsPayload(await _api.getDto(ApiPaths.etaProfile(siteId))),
      );

  Future<void> saveEtaProfile(String siteId, EtaProfileDraftDto draft) =>
      _api.put(ApiPaths.etaProfile(siteId), draft.payload);

  Future<List<EtaTaxCodeDto>> etaTaxCodes(String siteId) async => [
    for (final row in await _api.getListDto(ApiPaths.etaTaxCodes(siteId)))
      EtaTaxCodeDto.fromPayload(SettingsPayload(row)),
  ];

  Future<void> saveEtaTaxCode(String siteId, EtaTaxDraftDto draft) =>
      _api.put(ApiPaths.etaTaxCodes(siteId), draft.payload);

  Future<void> deleteEtaTaxCode(String siteId, EtaTaxCodeDto row) =>
      _api.delete(ApiPaths.etaTaxCode(siteId, row.code, row.subtype));
}
