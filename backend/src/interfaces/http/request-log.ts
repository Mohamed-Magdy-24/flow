/** What a request log line keeps: method, path and request id. The query string is dropped because it can carry tickets. */
export function requestLogView(req: { method?: string; url?: string; id?: unknown }): { method?: string; url: string; id?: unknown } {
  return { method: req.method, url: (req.url ?? '').split('?')[0] ?? '', id: req.id };
}
