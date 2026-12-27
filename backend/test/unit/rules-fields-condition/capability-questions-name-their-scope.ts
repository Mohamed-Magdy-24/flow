import { describe, expect, it } from 'vitest';
import { can, canOnDocumentType, canOnStage, capabilityRefusal, defaultRolesOf, stageDecision } from '../../../src/domain/capabilities.js';
import { SITE, DEPT, principal, rule, resource, OTHER_SITE } from './field-visibility-under-rules.js';

describe('capability questions that name their scope', () => {
  const paper = {
    siteId: SITE,
    documentTypeId: 'type-1',
    id: 'paper-1',
    departmentId: DEPT,
    status: 'STAGE_2',
    creatorId: 'user-9',
    amount: 100,
    stepNo: 2,
  };

  it('a factory grant answers for that factory only', () => {
    const p = principal([rule({ code: 'pay-here', action: 'documents.pay', resource: resource({ kind: 'factory', siteId: SITE }) })]);
    expect(can(p, 'documents.pay', SITE)).toBe(true);
    expect(can(p, 'documents.pay', OTHER_SITE)).toBe(false);
    expect(can(p, 'documents.pay')).toBe(false);
  });

  it('a type grant must name the type; a general allow is not a grant on any type', () => {
    const general = principal([rule({ code: 'create', action: 'documents.create' })]);
    expect(canOnDocumentType(general, 'documents.create', 'type-1')).toBe(false);
    const typed = principal([
      rule({ code: 'create-type', action: 'documents.create', resource: resource({ kind: 'documentType', documentTypeId: 'type-1' }) }),
    ]);
    expect(canOnDocumentType(typed, 'documents.create', 'type-1')).toBe(true);
    expect(canOnDocumentType(typed, 'documents.create', 'type-2')).toBe(false);
    const denied = principal([
      rule({
        code: 'create-type-deny',
        action: 'documents.create',
        resource: resource({ kind: 'documentType', documentTypeId: 'type-1' }),
        effect: 'deny',
      }),
    ]);
    expect(canOnDocumentType(denied, 'documents.create', 'type-1')).toBe(false);
  });

  it('a stage grant must name the stage, the type or the paper', () => {
    const general = principal([rule({ code: 'approve', action: 'documents.approve' })]);
    expect(canOnStage(general, 'documents.approve', 'step-1', paper)).toBe(false);
    const staged = principal([
      rule({ code: 'approve-step', action: 'documents.approve', resource: resource({ kind: 'step', stepId: 'step-1' }) }),
    ]);
    expect(canOnStage(staged, 'documents.approve', 'step-1', paper)).toBe(true);
    expect(canOnStage(staged, 'documents.approve', 'step-2', paper)).toBe(false);
    expect(stageDecision(staged, 'documents.approve', 'step-1', paper).decidedBy?.code).toBe('approve-step');
    const typed = principal([
      rule({ code: 'approve-type', action: 'documents.approve', resource: resource({ kind: 'documentType', documentTypeId: 'type-1' }) }),
    ]);
    expect(canOnStage(typed, 'documents.approve', 'step-9', paper)).toBe(true);
    const onPaper = principal([
      rule({ code: 'approve-paper', action: 'documents.approve', resource: resource({ kind: 'paper', paperId: 'paper-1' }) }),
    ]);
    expect(canOnStage(onPaper, 'documents.approve', 'step-9', paper)).toBe(true);
    expect(canOnStage(onPaper, 'documents.approve', 'step-9', { ...paper, id: 'paper-2' })).toBe(false);
  });

  it('the refusal names the deciding rule, and default roles come from the catalog', () => {
    const p = principal([rule({ code: 'no-pay', action: 'documents.pay', effect: 'deny' })]);
    expect(capabilityRefusal(p, 'documents.pay', 'You may not pay')).toMatchObject({
      code: 'forbidden',
      message: 'You may not pay',
      rule: 'no-pay',
      ruleReason: 'rule',
    });
    expect(capabilityRefusal(principal([]), 'documents.pay', 'You may not pay')).toMatchObject({ ruleReason: 'no-matching-rule' });
    expect(defaultRolesOf('documents.pay').length).toBeGreaterThan(0);
    expect(() => defaultRolesOf('documents.invented' as never)).toThrow(/Unknown capability/);
  });
});
