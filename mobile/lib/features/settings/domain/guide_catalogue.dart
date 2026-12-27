import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/onboarding/domain/onboarding_steps.dart';
import 'package:flow_mobile/features/settings/domain/guide_entry.dart';

/// Every Guide topic the catalogue knows, before the account's roles and
/// capabilities filter it down (see [guideEntriesFor]).
const guideCatalogue = <GuideEntry>[
  GuideEntry('access', capabilities: ['manageAccess'], target: 'access'),
  GuideEntry(
    'accessRequests',
    capabilities: ['manageAccess', 'manageUserRoles'],
    target: 'accessRequests',
  ),
  GuideEntry('account', target: 'account'),
  GuideEntry('accountSecurity', target: 'account'),
  GuideEntry('approvals', capabilities: ['documents.approve']),
  GuideEntry('archive', capabilities: ['archive']),
  GuideEntry('audit', capabilities: ['viewAudit'], target: 'audit'),
  GuideEntry(
    'automation',
    capabilities: ['admin.automations'],
    target: 'automation',
  ),
  GuideEntry('budgets', capabilities: ['budgets', 'dashboards']),
  GuideEntry('canvas', capabilities: ['manageDocuments'], target: 'types'),
  GuideEntry(
    'delegations',
    capabilities: ['manageDelegations', 'delegations.selfRequest'],
    target: 'delegations',
  ),
  GuideEntry('dependentPapers'),
  GuideEntry('documents'),
  GuideEntry(
    'integrations',
    capabilities: ['admin.integrations', 'integrations.ownAccount'],
    target: 'integrations',
  ),
  GuideEntry('liveGraph'),
  GuideEntry('locations', capabilities: ['manageSites'], target: 'locations'),
  GuideEntry('messages', capabilities: ['communication.dm']),
  GuideEntry(
    'navisionLink',
    capabilities: ['admin.integrations', 'integrations.ownAccount'],
    target: 'integrations',
  ),
  GuideEntry('notifications', target: 'notifications'),
  GuideEntry('pdfForm', capabilities: ['manageDocuments'], target: 'types'),
  GuideEntry('portal', capabilities: ['etaInvoice'], target: 'portal'),
  GuideEntry('productionOps', capabilities: ['viewAudit'], target: 'audit'),
  GuideEntry('resilience'),
  GuideEntry('scanForm', capabilities: ['manageDocuments'], target: 'types'),
  GuideEntry('securityReference', capabilities: ['viewAudit'], target: 'audit'),
  GuideEntry('signatures', target: 'account'),
  GuideEntry('startHere', target: 'guide'),
  GuideEntry('subflowNode', capabilities: ['manageDocuments'], target: 'types'),
  GuideEntry('tracking', capabilities: ['tracking']),
  GuideEntry('transferPaper'),
  GuideEntry('types', capabilities: ['manageDocuments'], target: 'types'),
  GuideEntry(
    'users',
    capabilities: [
      'manageUserRoles',
      'users.suspend',
      'users.resetPassword',
      'security.sessions',
    ],
    target: 'users',
  ),
];

GuideEntry? guideEntryById(String id) {
  for (final entry in guideCatalogue) {
    if (entry.id == id) return entry;
  }
  return null;
}

/// Whether [entry] is one this account reaches. Messages is the one
/// default-on capability: the shell shows it unless the server explicitly
/// turned it off, and the Guide matches the shell.
bool guideEntryVisible(PayloadDto me, GuideEntry entry) {
  if (entry.id == 'messages') {
    final effective = me['effective'];
    return effective is! Map || effective['communication.dm'] != false;
  }
  return entry.capabilities.isEmpty || hasAnyCapability(me, entry.capabilities);
}

/// The Guide for the logged-in account: only the topics its roles and
/// capabilities reach, sorted A–Z by the title in the person's language —
/// so Arabic sorts by Arabic, not by the English the ids happen to carry.
List<GuideEntry> guideEntriesFor(PayloadDto me, Strings t) {
  final entries = guideCatalogue.where((e) => guideEntryVisible(me, e)).toList()
    ..sort((a, b) => t(a.titleKey).compareTo(t(b.titleKey)));
  return entries;
}
