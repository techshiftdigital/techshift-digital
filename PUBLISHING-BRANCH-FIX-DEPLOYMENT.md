# TechShift Digital publishing branch fix v5.3.1

Prepared: 2 December 2026

## Root cause

The publisher used the correct singular GitHub endpoint to read a branch:

```text
GET /repos/{owner}/{repo}/git/ref/heads/{branch}
```

It reused that same singular path for the write. GitHub requires the plural endpoint when updating a reference:

```text
PATCH /repos/{owner}/{repo}/git/refs/heads/{branch}
```

The shared GitHub helper also treated every 404 response as an optional missing file. As a result, a 404 from the invalid branch-update request was converted to `null`, the result was not checked, and the editor displayed “Saved to GitHub” even though only an unattached commit object had been created.

## Permanent fix

The Worker now:

1. Uses separate helpers for branch reads and branch writes.
2. Reads with `/git/ref/heads/{branch}` and writes with `/git/refs/heads/{branch}`.
3. Permits a 404 only for explicit optional file reads.
4. Treats a failed reference update as a failed save.
5. Uses non-force reference updates, so a concurrent branch change cannot be overwritten.
6. Disables caching for authenticated GitHub requests.
7. Checks the PATCH response SHA.
8. Reads the branch again and confirms that the new commit is reachable before returning success to the editor.
9. Uses the same verified update path for article and video commits.

## Files in this overlay

Copy these files over the files with the same paths in the current repository:

- `cloudflare-worker/src/index.js`
- `qa/test-publishing-scale.mjs`
- `qa/verify-publishing.mjs`
- `package.json`
- `package-lock.json`
- `cloudflare-worker/package.json`
- `cloudflare-worker/package-lock.json`
- `build.mjs`
- `CHANGELOG.md`

The first three files contain the functional fix and regression coverage. The remaining files record the v5.3.1 release version and changelog.

## Apply safely

1. Download a fresh ZIP backup of the current GitHub `main` branch.
2. Create a branch named `publisher-ref-hotfix-v5.3.1` from the current `main` branch.
3. Copy the overlay files to the exact paths above.
4. Confirm the diff contains no article JSON, no `content/articles-index.json`, no uploaded article image, and no video inventory data.
5. Confirm no token, Access JWT, or Cloudflare secret appears in the diff.
6. Run the validation commands below.
7. Open a pull request into `main` and merge it after the checks pass.

Suggested commit message:

```text
Fix publisher GitHub branch reference update
```

## Local validation

From the repository root:

```bash
node --check cloudflare-worker/src/index.js
node --check qa/test-publishing-scale.mjs
node qa/test-publishing-scale.mjs
node qa/verify-video-manager.mjs
npm run validate:release
```

The scale test now proves that:

- article and index files are created in one commit;
- the write uses the plural `/git/refs/heads/main` endpoint;
- the configured branch resolves to the returned commit before success is reported; and
- a failed reference update returns an error rather than a false “saved” response.

## Deploy the publishing Worker

Merging the repository change is not enough. The article editor calls the separate `techshift-publishing-api` Worker.

After the hotfix is on `main`:

```bash
cd cloudflare-worker
npm ci
npm run check
npm run dry-run
npm run deploy
```

Before deployment, confirm `GITHUB_BRANCH = "main"` in the production Worker configuration. Keep `GITHUB_TOKEN` only as an encrypted Worker secret. Do not paste secrets into source files.

## Production acceptance test

Use a new temporary draft or the next real article entered in the web editor. Do not use or recover commit `2622b91`.

1. Save the new article from the web editor.
2. Copy the commit SHA shown by the editor.
3. Open that commit in GitHub and confirm the page identifies `main` as containing the commit.
4. Open GitHub `main` and confirm the article JSON and `content/articles-index.json` entry are present.
5. For a published article, confirm Cloudflare starts a build for the same commit.
6. Verify the build succeeds and then check the public URL.

If GitHub rejects the reference update because `main` changed concurrently, the editor now returns an error instead of claiming success. Refresh the editor and save again so it starts from the new branch head.

## Explicit non-action

This hotfix does not inspect, restore, merge, cherry-pick, or republish detached commit `2622b91`. The old Riemann hypothesis article remains untouched, as requested.
