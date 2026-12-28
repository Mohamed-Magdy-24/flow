import 'package:flow_mobile/core/domain/capability.dart';
import 'package:flow_mobile/features/settings/domain/guide_entry.dart';

/// Guide topics M–W; see [guideCatalogue] for the whole list.
const guideCatalogueB = <GuideEntry>[
  GuideEntry(
    'messages',
    capabilities: [Capability.communicationDm],
    target: 'deskMessages',
  ),
  GuideEntry(
    'monitoring',
    capabilities: [Capability.monitoring],
    target: 'monitoring',
  ),
  GuideEntry(
    'myActivity',
    capabilities: [Capability.securityOwnAudit],
    target: 'myActivity',
  ),
  GuideEntry(
    'navisionLink',
    capabilities: [
      Capability.adminIntegrations,
      Capability.integrationsOwnAccount,
    ],
    target: 'integrations',
    orUsableIntegration: true,
  ),
  GuideEntry('newDocument', target: 'newDocument'),
  GuideEntry('notificationPrefs', target: 'notifications'),
  GuideEntry('notifications', target: 'deskNotifications'),
  GuideEntry(
    'paperPermissions',
    capabilities: [Capability.manageAccess],
    target: 'paperPermissions',
  ),
  GuideEntry('paperTools', target: 'deskMine'),
  GuideEntry(
    'pdfForm',
    capabilities: [Capability.manageDocuments],
    target: 'types',
  ),
  GuideEntry('portal', capabilities: [Capability.etaInvoice], target: 'portal'),
  GuideEntry(
    'productionOps',
    capabilities: [Capability.viewAudit],
    target: 'audit',
  ),
  GuideEntry('resilience', target: 'newDocument'),
  GuideEntry(
    'roles',
    capabilities: [Capability.manageUserRoles],
    target: 'roles',
  ),
  GuideEntry(
    'rules',
    capabilities: [Capability.rulesView, Capability.rulesManage],
    target: 'rules',
  ),
  GuideEntry(
    'scanForm',
    capabilities: [Capability.manageDocuments],
    target: 'types',
  ),
  GuideEntry(
    'securityReference',
    capabilities: [Capability.viewAudit],
    target: 'audit',
  ),
  GuideEntry('signatures', target: 'account'),
  GuideEntry('startHere', target: 'guide'),
  GuideEntry(
    'subflowNode',
    capabilities: [Capability.manageDocuments],
    target: 'types',
  ),
  GuideEntry(
    'tracking',
    capabilities: [Capability.tracking],
    target: 'tracking',
  ),
  GuideEntry('transferPaper', target: 'deskMine'),
  GuideEntry(
    'types',
    capabilities: [Capability.manageDocuments],
    target: 'types',
  ),
  GuideEntry(
    'users',
    capabilities: [
      Capability.manageUserRoles,
      Capability.usersSuspend,
      Capability.usersResetPassword,
      Capability.securitySessions,
      Capability.securityResetTwoFactor,
    ],
    target: 'users',
  ),
  GuideEntry('whatsapp', target: 'reports'),
];
