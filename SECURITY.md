# Security model

## Trust boundaries

- The public website is static and contains no GitHub credential, private article index, or draft metadata.
- The editor is static but must be available only through Cloudflare Access.
- The publishing API is on the same fully protected admin hostname.
- `workers.dev` is disabled so the Worker has no alternate public hostname.
- GitHub and Turnstile credentials are Cloudflare secrets.

## Owner authorization

The Worker cryptographically verifies the Access JWT signature against Cloudflare's team JWK endpoint, then verifies issuer, audience, expiry/not-before, and exact owner email. Authorization is server-side; browser visibility is not trusted. Keep the Access policy owner-only and do not create bypass rules.

## GitHub token and consistency

Use a fine-grained token restricted to the TechShift Digital repository with Contents read/write only. Article JSON, the private index, uploaded images, and stale-path deletion are assembled into one Git tree and commit. A concurrent branch change causes the ref update to fail rather than overwrite silently.

## Content controls

The API validates article structure, slugs, translation keys, categories, languages, dates, block counts, text lengths, image MIME types, image size, and upload count. The generator escapes text and filters paragraph HTML. Drafts and the private index are excluded from the public build.

## Guest articles

Guests receive no dashboard, GitHub, or Cloudflare access. They submit a proposal through Contact Us. Only the owner publishes approved work. Sponsored relationships must be disclosed.

## Contact form

The public contact endpoint requires Cloudflare Turnstile, validates input, enforces allowed origins, uses a honeypot, and sends through a Cloudflare Email Routing binding. It does not expose the destination mailbox in browser code.
