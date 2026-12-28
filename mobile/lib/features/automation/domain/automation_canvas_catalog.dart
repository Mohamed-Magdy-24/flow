// The workflow canvas vocabulary, mirroring the web board's catalog.

/// The card kinds the web canvas offers, in its order.
const automationNodeKinds = [
  'trigger',
  'condition',
  'action',
  'wait',
  'loop',
  'end',
];

/// The sides a wire leaves a card by, per kind — the web board's table.
const automationNodeSides = <String, List<String>>{
  'condition': ['true', 'false'],
  'loop': ['body', 'done'],
};

const automationActions = [
  'create_paper',
  'set_field',
  'assign_stage',
  'decide',
  'webhook',
  'notify',
  'start_workflow',
];

const automationTriggerTypes = [
  'paper_created',
  'paper_submitted',
  'stage_approved',
  'stage_returned',
  'paper_status',
  'deadline_passed',
  'field_changed',
  'webhook',
  'schedule',
];

const automationPaperColumns = [
  'paper.number',
  'paper.amount',
  'paper.currency',
  'paper.status',
  'paper.step',
  'paper.typeCode',
  'paper.summary',
];

const automationComparisons = [
  'eq',
  'neq',
  'gt',
  'gte',
  'lt',
  'lte',
  'contains',
  'in',
  'empty',
  'notEmpty',
];

/// Paper columns a set-field card can write directly.
const automationSetFieldKeys = ['amount', 'summary', 'currency'];
