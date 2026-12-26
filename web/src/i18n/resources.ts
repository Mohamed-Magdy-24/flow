import en0 from './en_parts/part_0.json';
import en1 from './en_parts/part_1.json';
import en2 from './en_parts/part_2.json';
import en3 from './en_parts/part_3.json';
import en4 from './en_parts/part_4.json';
import en5 from './en_parts/part_5.json';
import en6 from './en_parts/part_6.json';
import en7 from './en_parts/part_7.json';
import en8 from './en_parts/part_8.json';
import en9 from './en_parts/part_9.json';
import en10 from './en_parts/part_10.json';
import en11 from './en_parts/part_11.json';
import en12 from './en_parts/part_12.json';
import en13 from './en_parts/part_13.json';
import en14 from './en_parts/part_14.json';
import en15 from './en_parts/part_15.json';
import en16 from './en_parts/part_16.json';
import en17 from './en_parts/part_17.json';
import en18 from './en_parts/part_18.json';
import en19 from './en_parts/part_19.json';
import en20 from './en_parts/part_20.json';
import ar0 from './ar_parts/part_0.json';
import ar1 from './ar_parts/part_1.json';
import ar2 from './ar_parts/part_2.json';
import ar3 from './ar_parts/part_3.json';
import ar4 from './ar_parts/part_4.json';
import ar5 from './ar_parts/part_5.json';
import ar6 from './ar_parts/part_6.json';
import ar7 from './ar_parts/part_7.json';
import ar8 from './ar_parts/part_8.json';
import ar9 from './ar_parts/part_9.json';
import ar10 from './ar_parts/part_10.json';
import ar11 from './ar_parts/part_11.json';
import ar12 from './ar_parts/part_12.json';
import ar13 from './ar_parts/part_13.json';
import ar14 from './ar_parts/part_14.json';
import ar15 from './ar_parts/part_15.json';
import ar16 from './ar_parts/part_16.json';
import ar17 from './ar_parts/part_17.json';
import ar18 from './ar_parts/part_18.json';
import ar19 from './ar_parts/part_19.json';
import ar20 from './ar_parts/part_20.json';
import { guideAr, guideEn } from './guide-resources';
import { applyTerminology } from './terminology';

type Dict = { [key: string]: string | Dict };

/** Deep-merges `extra` over `base` without mutating either. */
function merge(base: Dict, extra: Dict): Dict {
  const out: Dict = { ...base };
  for (const [key, value] of Object.entries(extra)) {
    const existing = out[key];
    out[key] =
      value && typeof value === 'object' && existing && typeof existing === 'object'
        ? merge(existing, value)
        : value;
  }
  return out;
}

/**
 * The dictionaries exactly as the app loads them: the JSON resources, the
 * welcome/guide/tutorial strings merged in, and the Location terminology
 * applied over every string. Tests import these, not the raw JSON, so what
 * they prove is what a person reads.
 */
export const enJson: Dict = [en0, en1, en2, en3, en4, en5, en6, en7, en8, en9, en10, en11, en12, en13, en14, en15, en16, en17, en18, en19, en20].reduce((a,p)=>merge(a,p as Dict),{} as Dict);
export const arJson: Dict = [ar0, ar1, ar2, ar3, ar4, ar5, ar6, ar7, ar8, ar9, ar10, ar11, ar12, ar13, ar14, ar15, ar16, ar17, ar18, ar19, ar20].reduce((a,p)=>merge(a,p as Dict),{} as Dict);
export const enResources: Dict = applyTerminology(
  merge(enJson, guideEn as unknown as Dict),
  'en',
);
export const arResources: Dict = applyTerminology(
  merge(arJson, guideAr as unknown as Dict),
  'ar',
);
