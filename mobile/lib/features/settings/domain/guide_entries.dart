import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/onboarding/domain/onboarding_steps.dart';
import 'package:flow_mobile/features/settings/domain/guide_progress.dart';

/// One Guide topic. [capabilities] is any-of: the topic shows when the
/// account holds one of them; empty means everyone. [target] names the
/// configure screen its Open button pushes (null: explanation only, the
/// thing itself lives on the desk, not in Settings).
class GuideEntry {
  const GuideEntry(this.id, {this.capabilities = const [], this.target});
  final String id;
  final List<String> capabilities;
  final String? target;

  String get titleKey => 'guide.entry.$id.title';
  String get bodyKey => 'guide.entry.$id.body';
}

const _allEntries = <GuideEntry>[
  GuideEntry('access', capabilities: ['manageAccess'], target: 'access'),
  GuideEntry('accessRequests',
      capabilities: ['manageAccess', 'manageUserRoles'],
      target: 'accessRequests'),
  GuideEntry('account', target: 'account'),
  GuideEntry('approvals', capabilities: ['documents.approve']),
  GuideEntry('archive', capabilities: ['archive']),
  GuideEntry('audit', capabilities: ['viewAudit'], target: 'audit'),
  GuideEntry('automation',
      capabilities: ['admin.automations'], target: 'automation'),
  GuideEntry('budgets', capabilities: ['budgets', 'dashboards']),
  GuideEntry('delegations',
      capabilities: ['manageDelegations', 'delegations.selfRequest'],
      target: 'delegations'),
  GuideEntry('documents'),
  GuideEntry('integrations',
      capabilities: ['admin.integrations', 'integrations.ownAccount'],
      target: 'integrations'),
  GuideEntry('locations', capabilities: ['manageSites'], target: 'locations'),
  GuideEntry('messages', capabilities: ['communication.dm']),
  GuideEntry('notifications', target: 'notifications'),
  GuideEntry('portal', capabilities: ['etaInvoice'], target: 'portal'),
  GuideEntry('tracking', capabilities: ['tracking']),
  GuideEntry('types', capabilities: ['manageDocuments'], target: 'types'),
  GuideEntry('users',
      capabilities: [
        'manageUserRoles',
        'users.suspend',
        'users.resetPassword',
        'security.sessions',
      ],
      target: 'users'),
];

GuideEntry? guideEntryById(String id) {
  for (final entry in _allEntries) {
    if (entry.id == id) return entry;
  }
  return null;
}

/// The Guide for the logged-in account: only the topics its roles and
/// capabilities reach, sorted A–Z by the title in the person's language —
/// so Arabic sorts by Arabic, not by the English the ids happen to carry.
/// Messages is the one default-on capability: the shell shows it unless the
/// server explicitly turned it off, and the Guide matches the shell.
bool _visible(JsonMap me, GuideEntry entry) {
  if (entry.id == 'messages') {
    final effective = me['effective'];
    return effective is! Map || effective['communication.dm'] != false;
  }
  return entry.capabilities.isEmpty ||
      hasAnyCapability(me, entry.capabilities);
}

List<GuideEntry> guideEntriesFor(JsonMap me, Strings t) {
  final entries = _allEntries.where((e) => _visible(me, e)).toList()
    ..sort((a, b) => t(a.titleKey).compareTo(t(b.titleKey)));
  return entries;
}

/// The step-by-step path for one role: guide entry ids in the order a
/// person new to the role should meet them. Unknown roles (a role created
/// in Settings after this build) fall back to the standard path plus
/// whatever their capabilities add through the A–Z list.
const _rolePaths = <String, List<String>>{
  'standard_user': ['account', 'documents', 'notifications', 'messages'],
  'dept_manager': [
    'account', 'approvals', 'documents', 'delegations', 'notifications'
  ],
  'factory_manager': [
    'account', 'approvals', 'tracking', 'archive', 'notifications'
  ],
  'accounts_admin': [
    'account', 'approvals', 'archive', 'tracking', 'notifications'
  ],
  'accountant': ['account', 'documents', 'archive', 'notifications'],
  'accounts_supervisor': [
    'account', 'approvals', 'archive', 'delegations', 'notifications'
  ],
  'accounts_manager': [
    'account', 'approvals', 'budgets', 'delegations', 'audit'
  ],
  'finance_manager': [
    'account', 'approvals', 'accessRequests', 'budgets', 'delegations',
    'audit'
  ],
  'treasury_manager': ['account', 'approvals', 'budgets', 'notifications'],
  'treasury_officer': ['account', 'approvals', 'documents', 'notifications'],
  'cfo': [
    'account', 'approvals', 'accessRequests', 'budgets', 'types', 'audit'
  ],
  'gm': ['account', 'approvals', 'budgets', 'tracking', 'audit'],
  'purchasing_manager': [
    'account', 'approvals', 'tracking', 'archive', 'notifications'
  ],
  'purchasing_officer': ['account', 'documents', 'tracking', 'notifications'],
  'auditor': ['account', 'audit', 'archive', 'tracking'],
  'system_admin': [
    'account', 'locations', 'users', 'access', 'types', 'integrations',
    'automation'
  ],
  'administrator': [
    'account', 'locations', 'users', 'access', 'accessRequests', 'types',
    'integrations', 'audit'
  ],
};

/// One tutorial step: a guide entry on a role's path. [stepId] is what
/// progress persists, so the same entry on two roles is two steps.
class TutorialStep {
  const TutorialStep(this.role, this.entry);
  final String role;
  final GuideEntry entry;
  String get stepId => '$role:${entry.id}';
  static const points = 10;
}

/// The tutorial for the logged-in account: one path per role it holds,
/// steps filtered to what its capabilities actually reach (a finance
/// manager without the audit capability is not sent to a locked screen).
/// A newly granted role simply appears here as a fresh path.
Map<String, List<TutorialStep>> tutorialFor(JsonMap me, Strings t) {
  final visible = {for (final e in guideEntriesFor(me, t)) e.id: e};
  return {
    for (final role in rolesOf(me))
      role: [
        for (final id in _rolePaths[role] ?? _rolePaths['standard_user']!)
          if (visible[id] != null) TutorialStep(role, visible[id]!),
      ],
  };
}

/// Step ids on one role's path for this account, language-free, so the
/// cubit can tell when a pending role's tutorial is complete and ack it.
List<String> tutorialStepIdsFor(JsonMap me, String role) => [
      for (final id in _rolePaths[role] ?? _rolePaths['standard_user']!)
        if (guideEntryById(id) case final entry? when _visible(me, entry))
          '$role:$id',
    ];
