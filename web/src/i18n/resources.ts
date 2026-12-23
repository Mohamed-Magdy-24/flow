import arJson from './ar.json';
import enJson from './en.json';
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
export const enResources: Dict = applyTerminology(
  merge(enJson as Dict, guideEn as unknown as Dict),
  'en',
);
export const arResources: Dict = applyTerminology(
  merge(arJson as Dict, guideAr as unknown as Dict),
  'ar',
);
