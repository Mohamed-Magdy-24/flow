/**
 * A refused capability save names an override by its place in the list that was sent
 * (overrides.3.key). That place means nothing to a person looking at a grid of capabilities, so it
 * is read back as the capability and the scope they chose. A refusal about the list itself, or one
 * whose row is no longer there, keeps its own sentence rather than pointing at the wrong row.
 */
const ROW_PATH = /^overrides\.(\d+)(?:\.(.+))?$/;

export interface SentOverride { key: string; siteId?: string | undefined }

export function capabilityRefusalRows(
  sentences: { [path: string]: string },
  sent: SentOverride[],
  nameOf: (key: string) => string,
  scopeOf: (siteId: string | undefined) => string,
): string[] {
  const rows: string[] = [];
  for (const [path, sentence] of Object.entries(sentences)) {
    if (path === 'reason' || path === '_') continue;
    const match = ROW_PATH.exec(path);
    const override = match ? sent[Number(match[1])] : undefined;
    if (!override) { rows.push(sentence); continue; }
    rows.push(`${nameOf(override.key)} (${scopeOf(override.siteId)}): ${sentence}`);
  }
  return rows;
}
