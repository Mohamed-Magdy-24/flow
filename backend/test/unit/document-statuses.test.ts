import { describe, expect, it } from 'vitest';
import { defaultStatuses, labelStatuses, stageStatusCode, statusCodeOf } from '../../src/domain/document-statuses.js';

const threeSteps = [{ stepNo: 1 }, { stepNo: 2 }, { stepNo: 3 }];

describe('document type statuses', () => {
  it('starts with the draft, one status per stage in order, then the states a document can end in', () => {
    const list = defaultStatuses(threeSteps);
    expect(list.map((s) => s.code)).toEqual([
      'DRAFT',
      'STAGE_1',
      'STAGE_2',
      'STAGE_3',
      'RETURNED',
      'RETURNED_TO_ADMIN',
      'AT_PURCHASING',
      'APPROVED',
      'PAID',
      'CANCELLED',
    ]);
    expect(list.filter((s) => s.kind === 'stage').map((s) => s.stepNo)).toEqual([1, 2, 3]);
    expect(list.find((s) => s.code === 'APPROVED')?.stepNo).toBeNull();
  });

  it('reads the current status of a document from its own list', () => {
    expect(statusCodeOf({ status: 'DRAFT', currentStep: null })).toBe('DRAFT');
    expect(statusCodeOf({ status: 'IN_REVIEW', currentStep: 4 })).toBe(stageStatusCode(4));
    expect(statusCodeOf({ status: 'PAID', currentStep: null })).toBe('PAID');
  });

  it('keeps the labels and the order the admin chose', () => {
    const defaults = defaultStatuses(threeSteps);
    const list = labelStatuses(defaults, [
      { code: 'DRAFT', nameEn: 'Being written', nameAr: 'قيد الكتابة' },
      { code: 'STAGE_2', nameEn: 'With the factory head', nameAr: 'مع مدير المصنع' },
      { code: 'STAGE_1', nameEn: 'With the department head', nameAr: 'مع مدير القسم' },
      ...defaults.filter((d) => !['DRAFT', 'STAGE_1', 'STAGE_2'].includes(d.code)).map((d) => ({ code: d.code })),
    ]);
    expect(list[0]).toMatchObject({ code: 'DRAFT', nameEn: 'Being written', seq: 1 });
    expect(list[1]).toMatchObject({ code: 'STAGE_2', nameEn: 'With the factory head', seq: 2, stepNo: 2 });
    expect(list[2]).toMatchObject({ code: 'STAGE_1', seq: 3 });
  });

  it('refuses a status the type does not have, a duplicate, and a list that drops one', () => {
    const defaults = defaultStatuses(threeSteps);
    expect(() => labelStatuses(defaults, [{ code: 'STAGE_9' }, ...defaults.filter((d) => d.code !== 'STAGE_9').map((d) => ({ code: d.code }))])).toThrow(/does not belong/);
    expect(() => labelStatuses(defaults, defaults.map((d) => ({ code: d.code })).concat([{ code: 'DRAFT' }]))).toThrow(/twice/);
    expect(() => labelStatuses(defaults, defaults.filter((d) => d.code !== 'PAID').map((d) => ({ code: d.code })))).toThrow(/Every status/);
  });

  it('keeps the labels already in place when a caller does not send the list', () => {
    const defaults = defaultStatuses(threeSteps);
    const existing = labelStatuses(defaults, [
      { code: 'DRAFT', nameEn: 'Being written', nameAr: 'قيد الكتابة' },
      ...defaults.filter((d) => d.code !== 'DRAFT').map((d) => ({ code: d.code })),
    ]);
    const kept = labelStatuses(defaults, [], existing);
    expect(kept[0]).toMatchObject({ code: 'DRAFT', nameEn: 'Being written', nameAr: 'قيد الكتابة', seq: 1 });
    expect(kept[1]?.nameEn).toBeNull();
  });
});
