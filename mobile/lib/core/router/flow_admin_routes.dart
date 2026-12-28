import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';

import 'package:flow_mobile/core/domain/effective_capabilities_dto.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens.dart';
import 'package:flow_mobile/features/pending_changes/presentation/views/pending_changes_screen.dart';
import 'package:flow_mobile/features/rules/presentation/views/rules_screen.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/access_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/capabilities_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/csv_import_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_types_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen.dart';

import 'flow_routes.dart';

/// The administration routes: access, users, rules, pending changes and
/// the rest of the settings surfaces, split from the main route table
/// so each file stays within the size limit.
List<GoRoute> flowAdminRoutes() {
  GoRoute route(FlowRoute r, Widget Function(BuildContext, GoRouterState) b) =>
      GoRoute(path: r.path, name: r.name, builder: b);
  return [
    route(FlowRoute.access, (c, s) => const AccessScreen()),
    route(FlowRoute.users, (c, s) {
      final a = s.extra as UsersArgs?;
      return UsersScreen(
        roleCatalog: a?.roleCatalog ?? const [],
        roleDetails: a?.roleDetails ?? const [],
        eff: a?.eff ?? const EffectiveCapabilitiesDto.empty(),
        myId: a?.myId,
      );
    }),
    route(FlowRoute.documentTypes, (c, s) => const DocTypesScreen()),
    route(
      FlowRoute.capabilities,
      (c, s) => CapabilitiesScreen(
        user: s.extra as SettingsUserDto? ?? const SettingsUserDto.empty(),
      ),
    ),
    route(FlowRoute.configTransfer, (c, s) => const ConfigTransferScreen()),
    route(FlowRoute.paperPermissions, (c, s) => const PaperPermissionsScreen()),
    route(FlowRoute.rolesAdmin, (c, s) => const RolesAdminScreen()),
    route(FlowRoute.etaSettings, (c, s) => const EtaSettingsScreen()),
    route(FlowRoute.accessRequests, (c, s) => const AccessRequestsScreen()),
    route(FlowRoute.pendingChanges, (c, s) => const PendingChangesScreen()),
    route(FlowRoute.rules, (c, s) {
      final a = s.extra as RulesArgs?;
      return RulesScreen(
        canWrite: a?.canWrite ?? false,
        grantStepId:
            a?.grantStepId ??
            RulesRouteDto.fromQueryParameters(s.uri.queryParameters).stepId,
      );
    }),
    route(FlowRoute.csvImport, (c, s) {
      final a = s.extra as CsvImportArgs?;
      return CsvImportScreen(
        canUsers: a?.canUsers ?? false,
        canPapers: a?.canPapers ?? false,
      );
    }),
  ];
}
