import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';
import 'package:flow_mobile/features/settings/data/repositories/admin_access_gateway.dart';
import 'package:flow_mobile/features/settings/data/repositories/admin_catalog_gateway.dart';
import 'package:flow_mobile/features/settings/data/repositories/admin_cycles_gateway.dart';
import 'package:flow_mobile/features/settings/data/repositories/admin_integrations_gateway.dart';
import 'package:flow_mobile/features/settings/data/repositories/admin_transfer_gateway.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/config_transfer_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/csv_import_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/paper_permissions_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_editor_options_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_dtos.dart';

/// The catalogue surface (roles, ETA) is inherited from its gateway;
/// the rest delegates to one gateway per area.
class AdminRepositoryImpl extends AdminCatalogGateway
    implements AdminRepository {
  const AdminRepositoryImpl(super.api);
  AdminAccessGateway get _access => AdminAccessGateway(api);
  AdminCyclesGateway get _cycles => AdminCyclesGateway(api);
  AdminIntegrationsGateway get _integrations => AdminIntegrationsGateway(api);
  AdminTransferGateway get _transfer => AdminTransferGateway(api);

  @override
  Future<List<CycleCanvasDto>> cycles() => _cycles.cycles();
  @override
  Future<CycleBoardDto> saveCycle(String id, CycleCanvasSaveDto definition) =>
      _cycles.saveCycle(id, definition);
  @override
  Future<CycleBoardDto> autobuildCycle({
    required List<String> roles,
    num? threshold,
    String? thresholdRole,
  }) => _cycles.autobuildCycle(
    roles: roles,
    threshold: threshold,
    thresholdRole: thresholdRole,
  );
  @override
  Future<void> copyCycle(String id) => _cycles.copyCycle(id);
  @override
  Future<List<CycleOwnerWorkloadDto>> ownerWorkload() =>
      _cycles.ownerWorkload();
  @override
  Future<List<CycleHealthDto>> cycleHealth() => _cycles.cycleHealth();
  @override
  Future<List<CycleVersionDto>> cycleVersions(String cycleId) =>
      _cycles.cycleVersions(cycleId);
  @override
  Future<void> publishCycle(String cycleId) => _cycles.publishCycle(cycleId);
  @override
  Future<void> rollbackCycle(String cycleId, int version) =>
      _cycles.rollbackCycle(cycleId, version);
  @override
  Future<List<IntegrationConnectionDto>> integrations() =>
      _integrations.integrations();
  @override
  Future<List<IntegrationCallDto>> integrationCalls({
    String direction = '',
    String state = '',
  }) => _integrations.integrationCalls(direction: direction, state: state);
  @override
  Future<void> replayIntegrationCall(String id) =>
      _integrations.replayIntegrationCall(id);
  @override
  Future<List<OutboundDestinationDto>> outboundDestinations() =>
      _integrations.outboundDestinations();
  @override
  Future<OutboundDestinationDto> requestOutboundDestination({
    required String url,
    required DestinationPurpose purpose,
    String? note,
  }) => _integrations.requestOutboundDestination(
    url: url,
    purpose: purpose,
    note: note,
  );
  @override
  Future<OutboundDestinationDto> approveOutboundDestination(
    String id, {
    required bool allowPrivate,
  }) =>
      _integrations.approveOutboundDestination(id, allowPrivate: allowPrivate);
  @override
  Future<OutboundDestinationDto> revokeOutboundDestination(String id) =>
      _integrations.revokeOutboundDestination(id);
  @override
  Future<List<SettingsUserDto>> accessUsers() => _access.accessUsers();
  @override
  Future<AccessOptionsData> accessOptions() => _access.accessOptions();
  @override
  Future<PendingOutcome?> saveAccess(String userId, AccessGrantDraft access) =>
      _access.saveAccess(userId, access);
  @override
  Future<List<CapabilityOverrideDto>> capabilities(String userId) =>
      _access.capabilities(userId);
  @override
  Future<PendingOutcome?> saveCapabilities(
    String userId,
    List<CapabilityOverrideDto> overrides,
  ) => _access.saveCapabilities(userId, overrides);
  @override
  Future<PendingOutcome?> setReadOnly(String userId, bool readOnly) =>
      _access.setReadOnly(userId, readOnly);
  @override
  Future<List<SettingsUserDto>> users({bool includeDisabled = false}) =>
      _access.users(includeDisabled: includeDisabled);
  @override
  Future<void> createUser(NewUserDraft user) => _access.createUser(user);
  @override
  Future<void> setUserRoles(String userId, List<String> roleCodes) =>
      _access.setUserRoles(userId, roleCodes);
  @override
  Future<void> setUserSites(String userId, List<String> siteIds) =>
      _access.setUserSites(userId, siteIds);
  @override
  Future<void> setUserStatus(String userId, {required bool active}) =>
      _access.setUserStatus(userId, active: active);
  @override
  Future<String?> resetPassword(String userId) => _access.resetPassword(userId);
  @override
  Future<void> endUserSessions(String userId) =>
      _access.endUserSessions(userId);
  @override
  Future<List<SiteDto>> sites() => _transfer.sites();
  @override
  Future<void> createSite(LocationDraftDto site) => _transfer.createSite(site);
  @override
  Future<void> updateSite(String id, LocationDraftDto site) =>
      _transfer.updateSite(id, site);
  @override
  Future<CsvImportReportDto> csvImport({
    required String kind,
    String? csv,
    String? xlsxBase64,
    String? pdfBase64,
    required bool dryRun,
    String? idempotencyKey,
  }) => _transfer.csvImport(
    kind: kind,
    csv: csv,
    xlsxBase64: xlsxBase64,
    pdfBase64: pdfBase64,
    dryRun: dryRun,
    idempotencyKey: idempotencyKey,
  );
  @override
  Future<List<int>> exportConfiguration() => _transfer.exportConfiguration();
  @override
  Future<ConfigTransferReportDto> importConfiguration(
    String fileText, {
    required bool dryRun,
  }) => _transfer.importConfiguration(fileText, dryRun: dryRun);
  @override
  Future<List<ConfigTransferRowDto>> configurationTransfers() =>
      _transfer.configurationTransfers();
  @override
  Future<PaperPermissionsOverviewDto> paperPermissions() =>
      _transfer.paperPermissions();
  @override
  Future<PendingOutcome?> savePaperPermissions(
    String userId,
    List<PaperGrantDto> grants,
  ) => _transfer.savePaperPermissions(userId, grants);
}
