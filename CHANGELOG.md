# Changelog

## v5.2.1 — final deployment candidate

- Replaced per-article dashboard listing with a private one-request article index.
- Added locale-safe article storage and working translation relationships.
- Added reciprocal HTML and sitemap hreflang for editorial and article pages.
- Fully localized Contact subjects and client runtime messages.
- Added cryptographic Cloudflare Access JWT verification in the Worker.
- Added atomic article/index Git commits, stale-path cleanup, and saved-vs-live deployment states.
- Excluded drafts/private index metadata from the public build.
- Pinned clean Worker commands to Wrangler 4.55.0.
- Added a 120-record mixed-status multilingual scale test.

## v5.2.0 — consolidated editorial release

Initial consolidated package with the preserved v5.1.0 SEO foundation, editorial pages, owner dashboard, and publishing/contact Worker.
