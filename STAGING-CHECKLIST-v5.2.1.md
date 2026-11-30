# v5.2.1 staging and live-configuration checklist

These checks require the user's Cloudflare/GitHub environment and were intentionally not performed in this offline package revision.

## Cloudflare Access and Worker security

- [ ] Access permits only the intended owner email.
- [ ] The Access application covers the entire admin hostname and `/api/*`.
- [ ] No bypass, everyone, service-token, or alternate rule weakens owner-only access.
- [ ] `ACCESS_AUD`, `ACCESS_TEAM_DOMAIN`, and `ADMIN_EMAIL` exactly match the live application.
- [ ] Unauthenticated, expired, wrong-audience, forged-signature, and wrong-email tokens are rejected.
- [ ] `workers.dev` remains disabled and no alternate Worker route exists.

## GitHub and deployment

- [ ] Fine-grained token is repository-scoped with Contents read/write only.
- [ ] Branch protection permits the intended Worker commit workflow.
- [ ] Save draft creates one commit containing both article and private index.
- [ ] Publish creates the expected commit and triggers the correct Cloudflare build.
- [ ] Dashboard shows deployment pending until the public build is independently confirmed.
- [ ] Update, slug change, language change, unpublish, rollback, and image upload work end-to-end.

## Multilingual and public behavior

- [ ] Corresponding English, Spanish, and Portuguese articles switch directly to one another.
- [ ] HTML and sitemap `hreflang` are reciprocal in deployed pages.
- [ ] Drafts do not appear in HTML, listings, sitemap, public JSON, or search results.
- [ ] Responsive layout, keyboard navigation, focus order, screen-reader labels, and contrast pass in real browsers.

## Contact and operational checks

- [ ] Turnstile succeeds and rejects invalid tokens on apex and `www` as applicable.
- [ ] English, Spanish, and Portuguese subjects/status messages display correctly.
- [ ] Messages reach the verified destination; Reply-To uses the visitor address.
- [ ] Rate/abuse behavior and Email Routing limits are acceptable.
- [ ] Representative calculator interfaces and externally generated QR images work in staging.
