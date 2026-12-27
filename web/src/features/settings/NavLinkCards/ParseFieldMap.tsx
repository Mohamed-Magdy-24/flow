export function parseFieldMap(text: string): {[key: string]: string} {
  const map: {[key: string]: string} = {};
  for (const line of text.split('\n')) {
    const at = line.indexOf('=');
    if (at <= 0) continue;
    const from = line.slice(0, at).trim();
    const to = line.slice(at + 1).trim();
    if (from && to) map[from] = to;
  }
  return map;
}
