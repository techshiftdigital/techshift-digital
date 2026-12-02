# Changelog

## v5.3.1 — GitHub branch publishing hotfix

- Corrected GitHub reference updates to use `PATCH /git/refs/heads/{branch}` while retaining `GET /git/ref/heads/{branch}` for reads.
- Stopped treating every GitHub 404 as an optional missing file; failed branch updates now fail the save instead of reporting a detached commit as successful.
- Added no-cache GitHub requests and post-update branch verification before the editor receives a success response.
- Applied the same verified branch-update helper to article and video publishing.
- Extended the 120-record publishing test to verify branch reachability, the correct REST endpoint, and failed-update error handling.
- Did not restore, cherry-pick, or republish detached article commit `2622b91`.

## v5.2.1 — final deployment candidate

- Integrated the existing managed Turnstile widget (`0x4AAAAAAGai_EcewmXIHt7I`) into all localized Contact forms.
- Added strict server-side Turnstile action and hostname validation, a 10-second Siteverify timeout, fail-closed error handling, and per-widget token reset.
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
