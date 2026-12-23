import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens.dart';
import 'package:flow_mobile/features/portal/presentation/views/portal_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/access_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_types_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/factories_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/integrations_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen.dart';

/// The configure screen behind a Guide/onboarding target name, built with
/// the same arguments the drawer passes. Null for a target with no screen
/// (the topic is explained, and lived, on the desk).
Widget? guideTargetScreen(String? target, JsonMap me) => switch (target) {
      'account' => const AccountScreen(),
      'notifications' => const NotificationPrefsScreen(),
      'locations' => const LocationsScreen(),
      'people' || 'users' => UsersScreen(
          myId: me['id'] as String?,
          eff: (me['effective'] as Map<String, dynamic>?) ?? const {},
          roleCatalog: (((me['catalog'] as Map<String, dynamic>?)?['roles']
                      as List<dynamic>?) ??
                  AppConfig.fallbackRoles)
              .cast<String>(),
          roleDetails: (((me['catalog']
                      as Map<String, dynamic>?)?['roleDetails']
                  as List<dynamic>?) ??
              AppConfig.fallbackRoleDetails)
              .cast<Map<String, dynamic>>(),
        ),
      'access' => const AccessScreen(),
      'accessRequests' => const AccessRequestsScreen(),
      'types' => const DocTypesScreen(),
      'integrations' => const IntegrationsScreen(),
      'delegations' => DelegationsScreen(
          myId: me['id'] as String?,
          myName: '${me['fullName'] ?? ''}',
          canManage: me['effective']?['manageDelegations'] == true,
        ),
      'audit' => const AuditScreen(),
      'portal' => const PortalScreen(),
      'automation' => const AutomationWorkflowsScreen(),
      'guide' => const GuideScreen(),
      _ => null,
    };
