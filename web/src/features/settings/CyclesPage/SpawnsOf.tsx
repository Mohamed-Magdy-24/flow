import '.././CyclesPage.css';

export const spawnsOf = (node: { config: {[key: string]: unknown} }): { typeCode: string; required: boolean }[] => {
  const raw = (node.config.spawns as { typeCode?: string; required?: boolean }[] | undefined) ?? [];
  return raw.map((s) => ({ typeCode: s.typeCode ?? '', required: s.required !== false }));
};
