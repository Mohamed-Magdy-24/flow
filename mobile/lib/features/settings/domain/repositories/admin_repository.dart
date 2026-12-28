import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/config_transfer_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/csv_import_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/paper_permissions_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_editor_options_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_dtos.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/eta_settings_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/eta_tax_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/role_draft_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/roles_admin_dto.dart';

/// Administration: document types, users, factories and access. Every
/// answer is parsed into its typed DTO here, once; cubits and widgets
/// never see the server payload.
abstract interface class AdminRepository {
  Future<List<DocTypeDefinitionDto>> documentTypes();
  Future<void> createDocumentType(DocTypeSaveDto definition);
  Future<void> updateDocumentType(String id, DocTypeSaveDto definition);

  /// Uploads the printed form behind a type - a PDF, a scan, or a photo of the paper -
  /// and returns the field map the server detected or proposed by OCR, to confirm.
  Future<TemplateFieldsDto> uploadPdfTemplate(
    String id,
    String filename,
    List<int> bytes,
  );

  /// Every approval cycle with its board: the stages, what each one decides, whether it needs a
  /// signature, and the branch with its condition and where each side goes.
  Future<List<CycleCanvasDto>> cycles();

  /// Saves the whole cycle definition (`PUT /admin/cycles/:id`), the
  /// same write the web board makes, and returns the saved board —
  /// under a new cycle id when papers already walking keep the old
  /// version and the type moves to a fresh one.
  Future<CycleBoardDto> saveCycle(String id, CycleCanvasSaveDto definition);

  /// Per-cycle health rows (#46), parsed once; the board picks its own.
  Future<List<CycleHealthDto>> cycleHealth();

  /// A cycle's saved versions, newest first as the server lists them,
  /// and the publish/rollback writes behind the version panel.
  Future<List<CycleVersionDto>> cycleVersions(String cycleId);
  Future<void> publishCycle(String cycleId);
  Future<void> rollbackCycle(String cycleId, int version);

  /// Generates a board from approver roles in order (plus an optional
  /// over-threshold approver) through `POST /admin/cycles/autobuild`;
  /// the answer is unsaved, for review before the cycle save. This is
  /// also how a canvas template (#1) is applied.
  Future<CycleBoardDto> autobuildCycle({
    required List<String> roles,
    num? threshold,
    String? thresholdRole,
  });

  /// Duplicates a cycle server-side (#7), audited.
  Future<void> copyCycle(String id);

  /// Papers waiting on each named holder (#9), for stage cards.
  Future<List<CycleOwnerWorkloadDto>> ownerWorkload();

  /// The connections this installation has, and the log of what crossed them.
  Future<List<IntegrationConnectionDto>> integrations();
  Future<List<IntegrationCallDto>> integrationCalls({
    String direction = '',
    String state = '',
  });
  Future<void> replayIntegrationCall(String id);

  /// The outbound destination registry. Listing and deciding are
  /// administrator acts; requesting registers a pending destination and is
  /// open to any signed-in account. Pending means zero outbound calls.
  Future<List<OutboundDestinationDto>> outboundDestinations();
  Future<OutboundDestinationDto> requestOutboundDestination({
    required String url,
    required DestinationPurpose purpose,
    String? note,
  });
  Future<OutboundDestinationDto> approveOutboundDestination(
    String id, {
    required bool allowPrivate,
  });
  Future<OutboundDestinationDto> revokeOutboundDestination(String id);

  /// Access pages: the server decides who appears. Options carry the
  /// departments, types and factories to offer.
  Future<List<SettingsUserDto>> accessUsers();
  Future<AccessOptionsData> accessOptions();

  /// Null when applied at once; the pending outcome when held for a checker (202).
  Future<PendingOutcome?> saveAccess(String userId, AccessGrantDraft access);
  Future<List<CapabilityOverrideDto>> capabilities(String userId);
  Future<PendingOutcome?> saveCapabilities(
    String userId,
    List<CapabilityOverrideDto> overrides,
  );
  Future<PendingOutcome?> setReadOnly(String userId, bool readOnly);

  Future<List<SettingsUserDto>> users({bool includeDisabled = false});
  Future<void> createUser(NewUserDraft user);
  Future<void> setUserRoles(String userId, List<String> roleCodes);
  Future<void> setUserSites(String userId, List<String> siteIds);
  Future<void> setUserStatus(String userId, {required bool active});

  /// Returns the one-time temporary password.
  Future<String?> resetPassword(String userId);
  Future<void> endUserSessions(String userId);

  /// Spreadsheet/PDF import (#60): dry-run preview or commit, judged
  /// line by line by the server. Exactly one of [csv] (pasted or picked
  /// CSV text), [xlsxBase64] (a picked Excel file) and [pdfBase64] (a
  /// picked text-layer PDF) is sent. A commit carries an idempotency
  /// key so a retry replays paper rows instead of drafting them twice.
  Future<CsvImportReportDto> csvImport({
    required String kind,
    String? csv,
    String? xlsxBase64,
    String? pdfBase64,
    required bool dryRun,
    String? idempotencyKey,
  });

  /// Configuration transfer (#34), the web screen's three calls: the
  /// whole configuration as one file, a file read back (dry-run
  /// preview first, then apply; a widening import comes back pending
  /// for a checker), and the transfer history.
  Future<List<int>> exportConfiguration();
  Future<ConfigTransferReportDto> importConfiguration(
    String fileText, {
    required bool dryRun,
  });
  Future<List<ConfigTransferRowDto>> configurationTransfers();

  /// Paper rights (#34): who may create, send, receive and print a
  /// paper, location by location. A save that widens access comes
  /// back as a pending outcome instead of landing at once.
  Future<PaperPermissionsOverviewDto> paperPermissions();
  Future<PendingOutcome?> savePaperPermissions(
    String userId,
    List<PaperGrantDto> grants,
  );

  /// Position roles as data: the catalogue, and create/edit writes
  /// that answer pending when they widen access.
  Future<List<RoleRecordDto>> roles();
  Future<PendingOutcome?> createRole(RoleDraftDto draft);
  Future<PendingOutcome?> updateRole(RoleDraftDto draft);

  /// A factory's ETA identity and tax rates. The secret is write-only:
  /// the profile says whether one is stored, never what it is.
  Future<EtaProfileDto> etaProfile(String siteId);
  Future<void> saveEtaProfile(String siteId, EtaProfileDraftDto draft);
  Future<List<EtaTaxCodeDto>> etaTaxCodes(String siteId);
  Future<void> saveEtaTaxCode(String siteId, EtaTaxDraftDto draft);
  Future<void> deleteEtaTaxCode(String siteId, EtaTaxCodeDto row);

  Future<List<SiteDto>> sites();
  Future<void> createSite(LocationDraftDto site);
  Future<void> updateSite(String id, LocationDraftDto site);
}
