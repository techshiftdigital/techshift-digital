# TechShift Digital SEO remediation — v5.1.0

## What was corrected

### URL continuity

The 38 historical route families found in the Search Console audit now have an explicit outcome:

- **25 removed tools were restored as functional pages** in English, Spanish and Brazilian Portuguese.
- **12 renamed tool families receive locale-preserving permanent 301 redirects.**
- `/insights/excel-percentage-change/` redirects permanently to `/tools/percentage-change/`.

Restored tools include percentage difference, random number, countdown, electricity cost, weighted average, unit price, fuel cost, Roman numerals, days until, mean/median/mode, fraction operations, scientific notation, meeting cost, BMR, inflation, pace, QR code, productivity improvement, standard deviation, number-base conversion, password strength, BMI, retirement savings, SIP investment and time-zone conversion.

Renamed routes redirect as follows:

| Historical slug | Destination slug |
|---|---|
| `text-case-converter` | `case-converter` |
| `json-formatter-validator` | `json-formatter` |
| `simple-interest-calculator` | `simple-interest` |
| `aspect-ratio-calculator` | `aspect-ratio` |
| `break-even-calculator` | `break-even` |
| `margin-markup-calculator` | `markup-calculator` |
| `unix-timestamp-converter` | `unix-timestamp` |
| `discount` | `discount-calculator` |
| `compound-interest-calculator` | `compound-interest` |
| `word-counter` | `word-character-counter` |
| `loan-calculator` | `loan-payment` |
| `salary-calculator` | `salary-increase` |

Every redirect is repeated for `/es/` and `/pt-br/` so users and search engines remain in the requested language.

### Technical SEO

- The 404 page now uses `noindex,follow`.
- Canonical, hreflang, Open Graph URL and WebPage schema declarations were removed from the 404 page.
- `sitemap.xml` was regenerated from the source routes.
- Every indexable route has `en`, `es`, `pt-BR` and `x-default` alternates in the sitemap.
- Canonical and hreflang clusters are self-consistent across all three languages.
- All JSON-LD blocks are valid JSON and match their page URL and language.
- Internal links are checked against files and redirects.

### Content and snippets

- Tool pages now use concise, page-specific meta descriptions; none exceeds 160 characters.
- The Ratio Calculator title explicitly targets “Ratio Calculator.”
- Generic calculator introductions, instructions and FAQs were replaced with formula- and example-specific content.
- FAQ structured data is generated from the visible FAQ content.
- Tool-directory cards now use page-specific descriptions.

### Localization

- English boilerplate was removed from Spanish and Brazilian Portuguese calculator pages.
- Formula guidance, examples, spreadsheet guidance, FAQs, accessibility labels, category labels and footer text are localized.
- Restored tools have matching pages and navigation in all three languages.

### Regression protection

`qa/verify-seo-remediation.mjs` now checks:

- 75 tool definitions and 225 localized tool pages.
- Historical route restoration and 301 coverage.
- 404 indexing policy.
- Canonicals, hreflang and JSON-LD.
- Description length and removal of audited boilerplate.
- Spanish/Portuguese language leakage markers.
- Sitemap coverage and `x-default` parity.
- Broken internal links.

The build executes this SEO verification automatically.

## Deployment

Use these Cloudflare Pages settings:

- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Node version:** 20 or later

The package already contains a freshly generated `dist` directory, but the deployment pipeline should still run `npm run build` so future source changes cannot publish an incomplete snapshot.

## Post-deployment checks

1. Confirm `/`, `/tools/ratio-calculator/`, `/es/tools/ratio-calculator/` and `/pt-br/tools/ratio-calculator/` return HTTP 200.
2. Confirm `/tools/percentage-difference-calculator/` returns HTTP 200.
3. Confirm `/tools/json-formatter-validator/` returns a 301 to `/tools/json-formatter/`.
4. Confirm a nonexistent URL serves the custom 404 response and is not indexed.
5. Submit `https://techshiftdigital.com/sitemap.xml` in Google Search Console.
6. Request reindexing for the restored high-impression routes.
7. Retain the redirects permanently.
