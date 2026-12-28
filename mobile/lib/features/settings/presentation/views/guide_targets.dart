import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens.dart';
import 'package:flow_mobile/core/widgets/my_activity_screen.dart';
import 'package:flow_mobile/features/portal/presentation/views/portal_screen.dart';
import 'package:flow_mobile/features/productivity/reports_screen.dart';
import 'package:flow_mobile/features/rules/presentation/views/rules_screen.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/access_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/csv_import_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/cycles_list_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_types_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/factories_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/integrations_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen.dart';

/// The configure screen behind a Guide/onboarding target name, built with
/// the same arguments the drawer passes. Null for a target with no screen
/// (the topic is explained, and lived, on the desk).
Widget? guideTargetScreen(String? target, MeAccount me) {
  final account = ShellAccountDto.fromMe(me);
  return switch (target) {
    'account' => const AccountScreen(),
    'notifications' => const NotificationPrefsScreen(),
    'locations' => const LocationsScreen(),
    'people' || 'users' => UsersScreen(
      myId: account.id,
      eff: account.effective,
      roleCatalog: account.usersRoleCatalog,
      roleDetails: account.usersRoleDetails,
    ),
    'access' => const AccessScreen(),
    'accessRequests' => const AccessRequestsScreen(),
    'types' => const DocTypesScreen(),
    'integrations' => const IntegrationsScreen(),
    'delegations' => DelegationsScreen(
      myId: account.id,
      myName: account.fullName,
      canManage: account.capabilities.manageDelegations,
    ),
    'audit' => const AuditScreen(),
    'budgets' => BudgetsScreen(canEdit: account.capabilities.budgets),
    'portal' => const PortalScreen(),
    'automation' => const AutomationWorkflowsScreen(),
    'guide' => const GuideScreen(),
    'configTransfer' => const ConfigTransferScreen(),
    'csvImport' => CsvImportScreen(
      canUsers: account.capabilities.manageUserRoles,
      canPapers: account.capabilities.documentsCreateVisible,
    ),
    'cycles' => const CyclesListScreen(),
    'dashboards' => const DepartmentsScreen(),
    'eInvoicing' => const EtaSettingsScreen(),
    'monitoring' => const MonitoringScreen(),
    'myActivity' => const MyActivityScreen(),
    'paperPermissions' => const PaperPermissionsScreen(),
    'reports' => const ReportsScreen(),
    'roles' => const RolesAdminScreen(),
    'rules' => RulesScreen(canWrite: account.capabilities.rulesManage),
    _ => null,
  };
}
