# TechShift Digital v5.2.1 deployment guide

This package has **not** been deployed. Use a staging branch/project first, then promote only after the staging checklist passes.

## 1. Validate the clean package

Requirements: Node.js 20 or newer and npm.

```bash
npm ci
npm run validate:release
```

Expected: public build/SEO/publishing checks, admin build, Worker syntax, and the 120-record scale test all pass.

## 2. Prepare GitHub without secrets

1. Back up the current repository or create a release tag.
2. Replace repository contents with this package in a staging branch first.
3. Search the staged change for tokens, private keys, owner configuration, and unintended drafts.
4. Keep `content/articles-index.json` and `content/articles/**` in the private source repository; they are intentionally excluded from `dist`.
5. Commit and push the staging branch.

The public Cloudflare project remains:

- Build command: `npm ci && npm run build`
- Output directory: `dist`
- Node version: 20 or newer

## 3. Deploy the private dashboard to staging

Create or update a separate Cloudflare Pages project:

- Build command: `npm ci && npm run build:admin`
- Output directory: `admin-dist`
- Staging hostname: a non-production hostname protected by Cloudflare Access
- Production hostname after approval: `admin.techshiftdigital.com`

The Access application must cover the entire hostname, including `/api/*`. Do not create bypass policies.

## 4. Configure the Worker

Edit only the non-secret placeholders in `cloudflare-worker/wrangler.toml`:

- `GITHUB_OWNER`
- `GITHUB_REPO`
- `GITHUB_BRANCH` (use the staging branch first)
- `ADMIN_EMAIL`
- `ACCESS_AUD`
- `ACCESS_TEAM_DOMAIN` (for example, `your-team.cloudflareaccess.com`)
- `CONTACT_TO`
- Email Routing destination

Use a fine-grained GitHub token restricted to the repository with **Contents: Read and write** only. Store secrets in Cloudflare, never in Git:

```bash
cd cloudflare-worker
npm run check
npx --yes wrangler@4.55.0 secret put GITHUB_TOKEN
npx --yes wrangler@4.55.0 secret put TURNSTILE_SECRET_KEY
npm run dry-run
npm run deploy
```

`workers_dev = false` prevents an alternate public Worker hostname. The admin route must remain behind Access. The public contact routes are protected by Turnstile and strict Origin checks.

## 5. Configure Contact Us

1. Create a Turnstile widget for `techshiftdigital.com` and `www.techshiftdigital.com` if `www` serves pages directly.
2. Add the public site key to `public/assets/contact-config.js`.
3. Add the secret with the pinned Wrangler command above.
4. Verify the destination mailbox in Cloudflare Email Routing.
5. Confirm `CONTACT_TO`, `CONTACT_FROM`, and the `CONTACT_EMAIL` binding.
6. Test English, Spanish, and Brazilian Portuguese forms in staging.

Until configured, the form fails safely with a localized “not configured” message.

## 6. Owner publishing behavior

- Opening the dashboard list reads only the private lightweight index.
- Opening an item fetches its full JSON.
- Saving writes the article and index through one Git commit.
- A draft remains private and is absent from public build data.
- Publishing reports “deployment pending” after the Git commit.
- Treat the article as live only after the Cloudflare build succeeds and its public URL returns the expected page.
- Changing slug or language removes the old source record in the same commit.

## 7. Production promotion and rollback

Complete every item in `STAGING-CHECKLIST-v5.2.1.md`. Then point the Worker to the production branch, deploy the three components, and repeat smoke tests. Roll back by reverting the v5.2.1 commit and redeploying the prior known-good Cloudflare builds. Preserve the repository tag/backup until post-deployment checks are complete.
