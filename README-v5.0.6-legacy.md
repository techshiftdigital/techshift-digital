# TechShift Digital v5.1.0 — SEO recovery release

This repository contains the corrected source and a deployable `dist` build for the TechShift Digital SEO audit remediation.

## Release summary

- 75 functional tools in each of three languages: English, Spanish and Brazilian Portuguese.
- 225 localized tool-detail pages and 262 HTML files in total.
- 25 historically indexed tools restored across all locales.
- 12 renamed route families covered by locale-preserving 301 redirects.
- Correct `noindex,follow` handling for the 404 page.
- Regenerated sitemap with `x-default` on every multilingual URL cluster.
- Page-specific calculator descriptions, guidance, examples and FAQs.
- Spanish and Portuguese calculator copy and interface labels localized.
- Automated SEO regression checks integrated into source and distribution builds.

See `SEO-REMEDIATION.md` for the complete route map and technical details.

## Build and verify

Requirements: Node.js 20 or later.

```bash
npm run check
npm run build
npm run verify:dist
```

A successful build creates the complete website in `dist/`.

## Cloudflare Pages deployment

- **Build command:** `npm run build`
- **Output directory:** `dist`

Do not configure Cloudflare to publish a previously cached or manually copied `dist` directory without running the build. The build deletes `dist`, copies the complete `public` source and runs all verification gates.

## Important files

- `public/` — authoritative website source.
- `dist/` — generated deployment output.
- `public/_redirects` — permanent historical route migrations.
- `public/sitemap.xml` — generated multilingual sitemap.
- `public/data/tools.json` — 75-tool catalog.
- `qa/verify-seo-remediation.mjs` — SEO regression gate.
- `SEO-REMEDIATION.md` — remediation and deployment notes.

## Preserved functionality

The release keeps the existing site design, calculator result layout, accessible language selector, video library and 166 authoritative video records while adding the SEO corrections.
