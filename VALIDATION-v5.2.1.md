# TechShift Digital v5.2.1 validation results

Validation date: 2026-11-30. No deployment was performed.

## Passed offline

- Public build, SEO remediation, historical routes, internal links, and agreed presentation fixes.
- 75 tool definitions and 225 localized tool pages.
- 166 preserved video records.
- 279 indexable pages in the release build: 93 per locale.
- 24 generated editorial pages with reciprocal HTML `hreflang` (`x-default`, `en`, `es`, `pt-BR`).
- Spanish and Brazilian Portuguese Contact subject labels and runtime states.
- Draft/private-index exclusion from public HTML and public article JSON.
- Worker JavaScript syntax and server-side signature-verification code path.
- Admin build parity.
- Scale test with 120 article records: 90 published, 30 drafts, 40 translation groups.
- Scale test confirmed one GitHub request for listing, full content on demand, atomic article/index commits, publish=pending, and unpublish=not-public.
- Archive safety and checksums (generated after final packaging).

## Environment-limited validation

The pinned Wrangler dry-run could not download the CLI in this analysis container because its npm package proxy returned HTTP 403. The package no longer depends on a global installation and pins `wrangler@4.55.0`; run `npm run dry-run` from `cloudflare-worker/` in a normal networked staging environment.

## Required live/staging validation

See `STAGING-CHECKLIST-v5.2.1.md`. Access policy enforcement, live JWK retrieval, GitHub permissions/branch protection, Cloudflare build completion, Turnstile, Email Routing, responsive/accessibility behavior, and production smoke tests cannot be proven offline.
