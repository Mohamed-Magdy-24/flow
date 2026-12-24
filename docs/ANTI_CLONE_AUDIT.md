# Anti-clone audit

- Browser bundle: only public `VITE_API_URL`/stale-time config; no secrets, prompts or server logic found. Production build explicitly `sourcemap: false`; verified build emits 0 `.map` files and no `sourceMappingURL`. Only console call is DEV-only i18n warning; no `debugger`.
- Admin/settings pages are lazy-loaded into separate chunks, not the initial bundle. Honest limit: static chunks remain downloadable by URL; real protection is server auth/capability checks on every API route, not hiding UI code. Fully withholding admin code would need auth-gated chunk serving/separate admin deployment.
- API: authenticated/capability guards on routes, global + credential rate limits, pagination capped (`pageSizeMax`, list limits ≤200), no Swagger/OpenAPI/docs endpoint shipped.
- Legal: root `NOTICE` proprietary/all-rights-reserved. Repo visibility is the decisive control: a public repo exposes source regardless of bundle hardening.
- Coordinate: land with/after PR #212; files `web/src/App.tsx`, `web/vite.config.ts`, `web/src/i18n/index.ts`, `NOTICE`, this doc. Verified `tsc --noEmit` clean and production build succeeds.
