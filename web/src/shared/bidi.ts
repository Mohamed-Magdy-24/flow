/** Wraps a name in Unicode isolates so an English name inside Arabic text (and vice versa) keeps its own direction. */
export function iso(text: string): string {
  return `\u2068${text}\u2069`;
}
