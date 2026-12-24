# Performance

How Flow stays fast on factory hardware and weak phones, and what to check
before blaming the network. Audited 2026-12-24 against the twelve usual
slow-app causes; each row says what Flow does today, not what it aspires to.

| Cause | Flow today |
| --- | --- |
| Blank screen while loading | Skeleton surfaces plus the animated mark on web and mobile; lists render their frame before data lands. |
| Heavy images | The web bundle ships no raster images (SVG mark, one variable woff2 font). Uploads accept WebP alongside PNG/JPEG; signatures and avatars are downscaled before storage and served with a private cache header. |
| Duplicate requests | React Query deduplicates identical in-flight queries and serves them from cache inside the stale window (`VITE_QUERY_STALE_MS`); retries live only in the API client, which knows which requests are safe to repeat. |
| A request per keystroke | Search boxes debounce 300 ms (`useDebouncedCallback`): one request per pause, never one per character. |
| Unbounded lists | Every list endpoint paginates server-side with a configured default and hard maximum page size (`pageParams`), and a cap on reported totals. |
| No CDN | Flow is normally self-hosted on the factory LAN, where a CDN adds nothing. If it is ever exposed beyond the LAN, put a CDN or reverse proxy in front of `/assets/` and `/fonts/` only — they are cacheable (`immutable` hashed assets, 30-day font). Never cache `/api/`: answers are `private, no-store` by design. |
| N+1 queries | Fan-outs are single statements (notifications, status rows, access grants use `unnest`/`ANY` batch inserts). Review rule: a query inside a loop over rows is a defect unless the loop is over a fixed, tiny set. |
| No compression | nginx gzips CSS/JS/JSON/SVG above 1 KB. Already-compressed payloads (PDF, images, zips) are left alone by type. |
| No caching | Hashed assets are `public, immutable` for a year, the font 30 days, avatars/signatures private minutes. API data is deliberately not HTTP-cached; freshness comes from the query cache and realtime invalidation. |
| Unused libraries | Web ships seven runtime dependencies, backend thirteen, each load-bearing. Adding one needs a reason a reviewer can repeat back; check bundle impact in the build output. |
| Everything loaded up front | Settings and secondary routes are `React.lazy` chunks; the first paint carries the shell and the landing route only. |
| Missing indexes | 125 indexes across migrations, added with the queries they serve. New list/filter queries ship with their index in the same migration. |

## Weak-phone check

Before a release, on the weakest phone available (or Chrome DevTools with
4x CPU throttling and Slow 4G):

1. Cold open: the mark/skeleton appears immediately; no white screen.
2. Inbox and document list: scrolling stays smooth, search answers after a
   typing pause without flicker or lost focus.
3. Open a paper with attachments: the cycle renders before attachments load.
4. Toggle airplane mode mid-load: a clear message with retry, never an
   endless spinner.
5. Repeat visit: hashed assets and font come from cache (no re-download).

Record the device and timings in the release notes when they regress;
"feels slow" without a device and a screen is not actionable.
