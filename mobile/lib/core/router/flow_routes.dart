import 'package:flow_mobile/core/domain/effective_capabilities_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_form_dto.dart';

import '../domain/role_detail_dto.dart';
import '../domain/site_dto.dart';

/// Typed route table for the mobile app (go_router).
enum FlowRoute {
  home('/'),
  desk('/desk/:view'),
  document('/documents/:id'),
  newDocument('/documents/new'),
  tracking('/tracking'),
  archive('/archive'),
  archiveItem('/archive/:id'),
  audit('/audit'),
  automation('/automation'),
  automationRun('/automation/runs/:id'),
  budgets('/budgets'),
  cycleBoard('/cycle-board'),
  delegations('/delegations'),
  access('/access'),
  users('/users'),
  documentTypes('/document-types'),
  guide('/guide'),
  thread('/threads/:id'),
  account('/account'),
  guideTarget('/guide/target'),
  capabilities('/users/capabilities'),
  automationWorkflows('/automation/workflows'),
  automationCanvas('/automation/workflows/:id/canvas'),
  myActivity('/my-activity'),
  accessRequests('/access-requests'),
  pendingChanges('/pending-changes'),
  rules('/settings/rules'),
  csvImport('/csv-import'),
  configTransfer('/configuration'),
  paperPermissions('/paper-permissions'),
  rolesAdmin('/settings/roles'),
  etaSettings('/settings/e-invoicing'),
  adminHub('/settings'),
  cycles('/settings/cycles'),
  navisionArchive('/archive/navision'),
  navisionModules('/navision'),
  portal('/portal'),
  whatsapp('/whatsapp'),
  reports('/reports'),
  emailPaper('/email-paper'),
  demoData('/demo-data'),
  notificationPrefs('/notification-prefs'),
  locations('/locations'),
  integrations('/integrations'),
  dashboards('/dashboards'),
  monitoring('/monitoring'),
  docTypeEditor('/document-types/editor'),
  onboardingTour('/guide/tour');

  const FlowRoute(this.path);
  final String path;

  /// The `:id` segment every detail route carries.
  static const idParameter = 'id';

  /// The `:view` segment the addressable desk route carries.
  static const viewParameter = 'view';

  /// The query key the web rules page's stage-grant arrival carries.
  static const stepIdParameter = 'stepId';
}

/// The id a detail route was opened with, parsed once at the router
/// boundary instead of indexing path parameters at every screen.
final class RouteIdDto {
  const RouteIdDto(this.id);

  factory RouteIdDto.fromPathParameters(Map<String, String> parameters) =>
      RouteIdDto(parameters[FlowRoute.idParameter]!);

  final String id;
}

/// The desk view a `/desk/:view` address names, parsed once at the
/// router boundary like [RouteIdDto]; an unknown name is the caller's
/// fallback, never a crash.
final class DeskRouteDto {
  const DeskRouteDto(this.viewName);

  factory DeskRouteDto.fromPathParameters(Map<String, String> parameters) =>
      DeskRouteDto(parameters[FlowRoute.viewParameter]);

  final String? viewName;
}

/// The stage a rules-builder arrival names (`?stepId=`), parsed once at
/// the router boundary like [RouteIdDto].
final class RulesRouteDto {
  const RulesRouteDto(this.stepId);

  factory RulesRouteDto.fromQueryParameters(Map<String, String> parameters) =>
      RulesRouteDto(parameters[FlowRoute.stepIdParameter]);

  final String? stepId;
}

/// Typed navigation arguments, replacing ad-hoc Map extras.
final class CycleBoardArgs {
  const CycleBoardArgs({required this.typeCode, required this.title});
  final String typeCode;
  final String title;
}

final class TrackingArgs {
  const TrackingArgs({this.sites = const []});
  final List<SiteDto> sites;
}

final class ArchiveArgs {
  const ArchiveArgs({
    required this.crossSearch,
    this.sites = const [],
    this.canUpload = false,
    this.canManage = false,
    this.canDelete = false,
  });
  final bool crossSearch;
  final List<SiteDto> sites;
  final bool canUpload;
  final bool canManage;
  final bool canDelete;
}

final class BudgetsArgs {
  const BudgetsArgs({this.canEdit = false});
  final bool canEdit;
}

final class DelegationsArgs {
  const DelegationsArgs({this.myId, this.myName = '', this.canManage = true});
  final String? myId;
  final String myName;
  final bool canManage;
}

final class ThreadArgs {
  const ThreadArgs({required this.id, required this.peer});
  final String id;
  final String peer;
}

final class NewDocumentArgs {
  const NewDocumentArgs({
    this.types = const [],
    this.sites = const [],
    this.canOnBehalf = false,
    this.ownerId,
  });
  final List<DocumentTypeDto> types;
  final List<DocumentSiteDto> sites;
  final bool canOnBehalf;
  final String? ownerId;
}

final class UsersArgs {
  const UsersArgs({
    this.roleCatalog = const [],
    this.roleDetails = const [],
    this.eff = const EffectiveCapabilitiesDto.empty(),
    this.myId,
  });
  final List<String> roleCatalog;
  final List<RoleDetailDto> roleDetails;
  final EffectiveCapabilitiesDto eff;
  final String? myId;
}

final class ArchiveItemArgs {
  const ArchiveItemArgs({this.canUpload = false, this.canDelete = false});
  final bool canUpload;
  final bool canDelete;
}

final class CsvImportArgs {
  const CsvImportArgs({this.canUsers = false, this.canPapers = false});
  final bool canUsers;
  final bool canPapers;
}

final class RulesArgs {
  const RulesArgs({this.canWrite = false, this.grantStepId});
  final bool canWrite;

  /// The running stage whose grant the builder opens prefilled for,
  /// as the web rules page reads its `?stepId=` arrival.
  final String? grantStepId;
}

final class DocTypeEditorArgs {
  const DocTypeEditorArgs({this.typeId});
  final String? typeId;
}
