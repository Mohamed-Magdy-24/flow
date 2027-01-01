import { CAPABILITIES } from '../capabilities.js';
import { PAPER_PERMISSION_KINDS } from '../paper-permissions.js';

/**
 * The verbs the product performs. A rule names one action, and an action is one of these verbs
 * on one thing. The list is closed: a rule cannot name an action the product does not perform,
 * so a typo cannot quietly grant nothing.
 */
export type ActionVerb =
  | 'view'
  | 'seePerson'
  | 'seeAmount'
  | 'create'
  | 'edit'
  | 'editField'
  | 'submit'
  | 'approve'
  | 'return'
  | 'pay'
  | 'purchase'
  | 'cancel'
  | 'print'
  | 'export'
  | 'download'
  | 'upload'
  | 'send'
  | 'receive'
  | 'transfer'
  | 'forward'
  | 'reassign'
  | 'moderate'
  | 'announce'
  | 'configure'
  | 'administer'
  | 'delegate'
  | 'request'
  | 'delete'
  | 'suspend'
  | 'reset';

export interface ActionDefinition {
  /** Stable code. A capability keeps the key it already had, so no rule and no screen has to be translated twice. */
  readonly code: string;
  readonly verb: ActionVerb;
  readonly area: string;
  readonly description: string;
}

/** The verb of every capability. One line per capability, so a missing verb is a compile error. */
const CAPABILITY_VERB: { readonly [capability: string]: ActionVerb } = {
  'documents.create': 'create',
  'documents.approve': 'approve',
  'documents.pay': 'pay',
  'documents.purchase': 'purchase',
  'documents.cancel': 'cancel',
  'documents.relay': 'transfer',
  'documents.exportPdf': 'export',
  'documents.openReceipts': 'view',
  'documents.etaInvoice': 'edit',
  'documents.etaSubmit': 'send',
  'files.upload': 'upload',
  'files.download': 'download',
  'files.downloadBulk': 'download',
  'visibility.otherFactories': 'view',
  'visibility.pipeline': 'view',
  'departments.viewOwn': 'view',
  'departments.viewSpecific': 'view',
  'departments.viewAll': 'view',
  'sites.viewDirectory': 'view',
  'reports.dashboards': 'view',
  'reports.export': 'export',
  'reports.view.summary': 'view',
  'reports.download.summary': 'download',
  'reports.monitoring': 'view',
  'reports.monitoring.department': 'view',
  'communication.chat': 'send',
  'communication.dm': 'send',
  'communication.dmAnyone': 'send',
  'communication.dmCrossSite': 'send',
  'communication.moderate': 'moderate',
  'communication.announce': 'announce',
  'admin.access': 'administer',
  'admin.userRoles': 'administer',
  'admin.factories': 'configure',
  'admin.documentTypes': 'configure',
  'admin.budgets': 'configure',
  'admin.delegations': 'delegate',
  'admin.audit': 'view',
  'admin.integrations': 'configure',
  'integrations.ownAccount': 'configure',
  'admin.eta': 'configure',
  'admin.configTransfer': 'configure',
  'admin.automations': 'configure',
  'tracking.view': 'view',
  'tracking.paper': 'edit',
  'tracking.transfer': 'transfer',
  'tracking.crossSite': 'view',
  'tracking.reminders': 'send',
  'archive.view': 'view',
  'archive.upload': 'upload',
  'archive.crossSearch': 'view',
  'archive.delete': 'delete',
  'archive.manage': 'administer',
  'archive.download': 'download',
  'documents.viewCreator': 'seePerson',
  'documents.viewHandlers': 'seePerson',
  'documents.editAfterSubmit': 'edit',
  'documents.deleteDraft': 'delete',
  'documents.createOnBehalf': 'create',
  'documents.forward': 'forward',
  'approvals.reassign': 'reassign',
  'approvals.bulkApprove': 'approve',
  'users.viewDirectory': 'seePerson',
  'users.suspend': 'suspend',
  'users.delete': 'delete',
  'users.resetPassword': 'reset',
  'security.sessions': 'administer',
  'security.resetTwoFactor': 'reset',
  'security.ownAudit': 'view',
  'security.breakGlass': 'view',
  'delegations.selfRequest': 'request',
  'access.rules.view': 'view',
  'access.rules.manage': 'administer',
};

/** The verbs of the paper rights the access screen grants one person at a time. */
const PAPER_PERMISSION_VERB: { readonly [capability: string]: ActionVerb } = {
  'papers.create': 'create',
  'papers.receive': 'receive',
  'papers.print': 'print',
  'papers.send': 'send',
};

/**
 * Actions that are not a capability: the field-level and person-level control the rules engine adds,
 * the scope action that answers "is this factory in reach", and the rules screen itself.
 */
const ADDITIONAL_ACTIONS: readonly ActionDefinition[] = [
  { code: 'factory.access', verb: 'view', area: 'visibility', description: 'Reach a factory: its papers, its people and its reports.' },
  { code: 'documents.view', verb: 'view', area: 'documents', description: 'Open a paper and read it.' },
  { code: 'documents.edit', verb: 'edit', area: 'documents', description: 'Change the content of a paper.' },
  { code: 'documents.viewField', verb: 'view', area: 'documents', description: 'Read one field of a paper.' },
  { code: 'documents.editField', verb: 'editField', area: 'documents', description: 'Change one field of a paper.' },
  { code: 'documents.viewAmount', verb: 'seeAmount', area: 'documents', description: 'See the amount on a paper.' },
  { code: 'documents.viewPerson', verb: 'seePerson', area: 'documents', description: "See a person's data on a paper: who created it, who handled it." },
  { code: 'documents.viewAttachment', verb: 'view', area: 'files', description: 'See that a paper has an attachment, and its name.' },
  { code: 'documents.downloadAttachment', verb: 'download', area: 'files', description: 'Download the attachment of a paper.' },
  { code: 'automation.read', verb: 'view', area: 'documents', description: 'Read a paper through the automation engine, with the fields the person may see.' },
  { code: 'automation.write', verb: 'edit', area: 'documents', description: 'Let the automation engine act on a paper in the name of the rule holder.' },
];

const capabilityActions: readonly ActionDefinition[] = CAPABILITIES.map((c) => {
  const verb = CAPABILITY_VERB[c.key];
  if (!verb) throw new Error(`Capability ${c.key} has no verb`);
  return { code: c.key, verb, area: c.area, description: c.description };
});

const paperActions: readonly ActionDefinition[] = PAPER_PERMISSION_KINDS.map((k) => ({
  code: k.code,
  verb: PAPER_PERMISSION_VERB[k.code] ?? 'view',
  area: 'documents',
  description: `The ${k.code.split('.')[1] ?? k.code} paper right, held factory by factory.`,
}));

export const ACTIONS: readonly ActionDefinition[] = [...capabilityActions, ...paperActions, ...ADDITIONAL_ACTIONS];

export const actionMap: ReadonlyMap<string, ActionDefinition> = new Map(ACTIONS.map((a) => [a.code, a]));

/** Every action in the catalog. A rule may name any of them, and nothing else. */
export function isKnownAction(code: string): boolean {
  return actionMap.has(code);
}

/** The verb an action performs, for grouping the rules screen by what a rule lets someone do. */
export function verbOf(code: string): ActionVerb {
  const action = actionMap.get(code);
  if (!action) throw new Error(`Unknown action: ${code}`);
  return action.verb;
}

/**
 * The capability actions. They are the actions that have a rule for every role today, so the
 * migration that writes today's behaviour into rules covers exactly this list.
 */
export const CAPABILITY_ACTIONS: readonly string[] = CAPABILITIES.map((c) => c.key);
