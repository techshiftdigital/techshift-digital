# TechShift Digital v5.2.1 release notes

## Resolved deployment blockers

1. **Cloudflare Free request profile:** dashboard listing now performs one GitHub request for the private index and loads a full article only on selection.
2. **Multilingual articles and SEO:** locale-safe storage, working `translationKey` groups, translated-article navigation, and reciprocal HTML/sitemap `hreflang` are implemented.
3. **Contact localization:** seven subject labels and all client runtime states are localized for Spanish and Brazilian Portuguese while canonical subject values remain stable for email handling.
4. **Clean Worker setup:** Worker scripts use pinned `npx --yes wrangler@4.55.0`; no global Wrangler installation is assumed.

## Additional hardening

- Cloudflare Access tokens are signature-verified with Web Crypto and Cloudflare JWKs before owner email authorization.
- Article and index edits share one Git tree/commit; concurrent ref updates fail safely instead of silently overwriting.
- Draft records and private index metadata are removed from public article data.
- Slug/language changes delete the old article source path in the same commit.
- The top-level YouTube field renders automatically when no matching YouTube block exists.
- The featured flag now drives a Featured Articles section.
- Contact supports apex and `www` origins/routes when both are configured.

No live site, Cloudflare, GitHub, Access, DNS, Turnstile, or email configuration was changed.
