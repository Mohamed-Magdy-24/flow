/** Workflow node vocabulary: kinds, sides, actions and comparisons. */

export const KINDS = ['trigger', 'condition', 'action', 'wait', 'loop', 'end'] as const;

export const SIDES: Record<string, readonly string[]> = { condition: ['true', 'false'], loop: ['body', 'done'] };

export const ACTIONS = ['create_paper', 'set_field', 'assign_stage', 'decide', 'webhook', 'notify', 'start_workflow'] as const;

export const PAPER_COLUMNS = ['paper.number', 'paper.amount', 'paper.currency', 'paper.status', 'paper.step', 'paper.typeCode', 'paper.summary'];

export const COMPARISONS = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'contains', 'in', 'empty', 'notEmpty'] as const;
