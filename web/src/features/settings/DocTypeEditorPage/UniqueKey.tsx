import '.././DocTypeEditorPage.css';

export function uniqueKey(base: string, taken: string[]): string {
  if (!base) return base;
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base}${n}`)) n++;
  return `${base}${n}`;
}
