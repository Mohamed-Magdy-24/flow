import 'package:flow_mobile/core/domain/payload_dto.dart';

import '../domain/site_dto.dart';

/// Typed route table for the mobile app (go_router).
enum FlowRoute {
  home('/'),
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
  automationWorkflows('/automation/workflows');

  const FlowRoute(this.path);
  final String path;
}

/// Typed navigation arguments, replacing ad-hoc Map extras.
final class CycleBoardArgs {
  const CycleBoardArgs({required this.typeCode, required this.title});
  final String typeCode;
  final String title;
}

final class TrackingArgs {
  const TrackingArgs({this.sites = const [], this.types = const []});
  final List<PayloadDto> sites;
  final List<PayloadDto> types;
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
  final List<PayloadDto> sites;
  final bool canUpload;
  final bool canManage;
  final bool canDelete;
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
  final List<PayloadDto> types;
  final List<SiteDto> sites;
  final bool canOnBehalf;
  final String? ownerId;
}

final class UsersArgs {
  const UsersArgs({
    this.roleCatalog = const [],
    this.roleDetails = const [],
    this.eff = const PayloadDto.empty(),
    this.myId,
  });
  final List<String> roleCatalog;
  final List<PayloadDto> roleDetails;
  final PayloadDto eff;
  final String? myId;
}

final class ArchiveItemArgs {
  const ArchiveItemArgs({this.canUpload = false, this.canDelete = false});
  final bool canUpload;
  final bool canDelete;
}
