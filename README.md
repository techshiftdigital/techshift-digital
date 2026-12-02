# TechShift Digital v5.2.1 — final deployment candidate

This package revises v5.2.0 without redesigning the public website. It preserves the existing calculators, 166-video library, multilingual routes, SEO recovery work, redirects, design, owner-only dashboard, and static HTML generation for published articles.

## What changed in v5.2.1

- A private `content/articles-index.json` lets the dashboard list all articles with one GitHub request; full article JSON loads only when opened.
- Article files are locale-safe (`content/articles/en|es|pt-br/<slug>.json`), so translations can share a slug.
- Article/index edits are written through one Git tree and commit, including stale-file deletion after a slug or language change.
- `translationKey` now drives article-to-article language navigation plus HTML and sitemap `hreflang`.
- Contact subjects and runtime messages are localized in English, Spanish, and Brazilian Portuguese.
- Cloudflare Access JWTs are cryptographically verified server-side against the team JWK set, then checked for issuer, audience, expiry, and exact owner email.
- Drafts and private index data are excluded from public HTML and `data/articles.json`.
- Publish messages report **saved to GitHub / deployment pending**, never “live” before Cloudflare succeeds.
- Worker commands pin Wrangler 4.55.0, so a clean extraction does not depend on a globally installed CLI.
- Automated scale validation covers 120 records: 90 published, 30 drafts, and 40 three-language translation groups.

## Validate locally

Use Node.js 20 or newer (Node 24 was used for this release):

```bash
npm ci
npm run validate:release
```

The Worker syntax check is offline. A clean Worker bundle/deploy dry-run uses the pinned command:

```bash
cd cloudflare-worker
npm run check
npm run dry-run
```

The dry-run downloads `wrangler@4.55.0` through `npx` on first use.

## Deployment

Start with `DEPLOYMENT-v5.2.1.md`. Do not deploy the public site, dashboard, or Worker until all placeholders are replaced and `STAGING-CHECKLIST-v5.2.1.md` passes.

This archive has not been deployed and contains no GitHub token, Turnstile secret, draft content in the public build, or live owner configuration.
Production deployment refresh - TechShift Digital v5.2.1
Rebuilt v5.2.1
Addition of video admin section
Puclish articles
