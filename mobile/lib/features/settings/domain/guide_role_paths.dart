import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/guide_catalogue.dart';
import 'package:flow_mobile/features/settings/domain/guide_entry.dart';
import 'package:flow_mobile/features/settings/domain/guide_progress.dart';

/// The step-by-step path for one role: guide entry ids in the order a
/// person new to the role should meet them. Unknown roles (a role created
/// in Settings after this build) fall back to the standard path plus
/// whatever their capabilities add through the A–Z list.
const guideRolePaths = <String, List<String>>{
  'standard_user': [
    'startHere',
    'account',
    'signatures',
    'documents',
    'liveGraph',
    'dependentPapers',
    'transferPaper',
    'resilience',
    'accountSecurity',
    'notifications',
    'messages',
  ],
  'dept_manager': [
    'startHere',
    'account',
    'approvals',
    'documents',
    'delegations',
    'notifications',
  ],
  'factory_manager': [
    'startHere',
    'account',
    'approvals',
    'tracking',
    'archive',
    'notifications',
  ],
  'accounts_admin': [
    'startHere',
    'account',
    'approvals',
    'archive',
    'tracking',
    'notifications',
  ],
  'accountant': [
    'startHere',
    'account',
    'documents',
    'archive',
    'notifications',
  ],
  'accounts_supervisor': [
    'startHere',
    'account',
    'approvals',
    'archive',
    'delegations',
    'notifications',
  ],
  'accounts_manager': [
    'startHere',
    'account',
    'approvals',
    'budgets',
    'delegations',
    'audit',
  ],
  'finance_manager': [
    'startHere',
    'account',
    'approvals',
    'accessRequests',
    'budgets',
    'delegations',
    'audit',
  ],
  'treasury_manager': [
    'startHere',
    'account',
    'approvals',
    'budgets',
    'notifications',
  ],
  'treasury_officer': [
    'startHere',
    'account',
    'approvals',
    'documents',
    'notifications',
  ],
  'cfo': [
    'startHere',
    'account',
    'approvals',
    'accessRequests',
    'budgets',
    'types',
    'audit',
  ],
  'gm': ['startHere', 'account', 'approvals', 'budgets', 'tracking', 'audit'],
  'purchasing_manager': [
    'startHere',
    'account',
    'approvals',
    'tracking',
    'archive',
    'notifications',
  ],
  'purchasing_officer': [
    'startHere',
    'account',
    'documents',
    'tracking',
    'notifications',
  ],
  'auditor': ['startHere', 'account', 'audit', 'archive', 'tracking'],
  'system_admin': [
    'startHere',
    'account',
    'signatures',
    'accountSecurity',
    'locations',
    'users',
    'access',
    'types',
    'canvas',
    'subflowNode',
    'pdfForm',
    'scanForm',
    'liveGraph',
    'integrations',
    'navisionLink',
    'automation',
    'productionOps',
    'securityReference',
  ],
  'administrator': [
    'startHere',
    'account',
    'signatures',
    'accountSecurity',
    'locations',
    'users',
    'access',
    'accessRequests',
    'types',
    'canvas',
    'subflowNode',
    'pdfForm',
    'scanForm',
    'liveGraph',
    'dependentPapers',
    'transferPaper',
    'integrations',
    'navisionLink',
    'resilience',
    'productionOps',
    'securityReference',
    'audit',
  ],
};

/// The tutorial for the logged-in account: one path per role it holds,
/// steps filtered to what its capabilities actually reach (a finance
/// manager without the audit capability is not sent to a locked screen).
/// A newly granted role simply appears here as a fresh path.
Map<String, List<TutorialStep>> tutorialFor(PayloadDto me, Strings t) {
  final visible = {for (final e in guideEntriesFor(me, t)) e.id: e};
  return {
    for (final role in rolesOf(me))
      role: [
        for (final id
            in guideRolePaths[role] ?? guideRolePaths['standard_user']!)
          if (visible[id] != null) TutorialStep(role, visible[id]!),
      ],
  };
}

/// Step ids on one role's path for this account, language-free, so the
/// cubit can tell when a pending role's tutorial is complete and ack it.
List<String> tutorialStepIdsFor(PayloadDto me, String role) => [
  for (final id in guideRolePaths[role] ?? guideRolePaths['standard_user']!)
    if (guideEntryById(id) case final entry? when guideEntryVisible(me, entry))
      '$role:$id',
];
