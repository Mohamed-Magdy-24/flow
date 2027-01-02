/** Rule condition/draft shapes and their empty values. */
import { type RuleBody } from '../../../shared/api/types';

export interface Term { fact: string; op: string; value: string }

export interface ConditionDraft { mode: 'all' | 'any'; terms: Term[] }

export const emptyCondition = (): ConditionDraft => ({ mode: 'all', terms: [] });

export const emptyDraft = (): RuleBody => ({ subject: { kind: 'everyone' }, action: 'documents.viewAmount', resource: { kind: 'global' }, effect: 'deny' });
