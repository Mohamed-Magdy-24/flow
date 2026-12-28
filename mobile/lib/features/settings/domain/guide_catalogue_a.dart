import 'package:flow_mobile/core/domain/capability.dart';
import 'package:flow_mobile/features/settings/domain/guide_entry.dart';

/// Guide topics A–L; see [guideCatalogue] for the whole list.
const guideCatalogueA = <GuideEntry>[
  GuideEntry(
    'access',
    capabilities: [Capability.manageAccess],
    target: 'access',
  ),
  GuideEntry(
    'accessRequests',
    capabilities: [Capability.manageAccess, Capability.manageUserRoles],
    target: 'accessRequests',
  ),
  GuideEntry('account', target: 'account'),
  GuideEntry('accountSecurity', target: 'account'),
  GuideEntry(
    'allDocuments',
    capabilities: [Capability.documentsApprove],
    target: 'deskAll',
  ),
  GuideEntry(
    'approvals',
    capabilities: [Capability.documentsApprove],
    target: 'deskApprovals',
  ),
  GuideEntry('archive', capabilities: [Capability.archive], target: 'archive'),
  GuideEntry('audit', capabilities: [Capability.viewAudit], target: 'audit'),
  GuideEntry(
    'automation',
    capabilities: [Capability.manageDocuments, Capability.adminAutomations],
    target: 'automation',
  ),
  GuideEntry(
    'budgets',
    capabilities: [Capability.budgets, Capability.dashboards],
    target: 'budgets',
  ),
  GuideEntry(
    'configTransfer',
    capabilities: [Capability.configTransfer],
    target: 'configTransfer',
  ),
  GuideEntry(
    'csvImport',
    capabilities: [Capability.manageUserRoles, Capability.documentsCreate],
    target: 'csvImport',
  ),
  GuideEntry(
    'cycles',
    capabilities: [Capability.manageDocuments],
    target: 'cycles',
  ),
  GuideEntry(
    'dashboards',
    capabilities: [Capability.dashboards],
    target: 'dashboards',
  ),
  GuideEntry(
    'canvas',
    capabilities: [Capability.manageDocuments],
    target: 'types',
  ),
  GuideEntry(
    'delegations',
    capabilities: [
      Capability.manageDelegations,
      Capability.delegationsSelfRequest,
    ],
    target: 'delegations',
  ),
  GuideEntry(
    'departments',
    capabilities: [Capability.manageSites],
    target: 'locations',
  ),
  GuideEntry('dependentPapers', target: 'deskMine'),
  GuideEntry('documents', target: 'deskMine'),
  GuideEntry(
    'eInvoicing',
    capabilities: [Capability.etaSettings],
    target: 'eInvoicing',
  ),
  GuideEntry('emailPaper', target: 'reports'),
  GuideEntry('guide', target: 'guide'),
  GuideEntry('home', target: 'home'),
  GuideEntry(
    'integrations',
    capabilities: [
      Capability.adminIntegrations,
      Capability.integrationsOwnAccount,
    ],
    target: 'integrations',
    orUsableIntegration: true,
  ),
  GuideEntry('liveGraph', target: 'deskMine'),
  GuideEntry(
    'locations',
    capabilities: [Capability.manageSites],
    target: 'locations',
  ),
];
