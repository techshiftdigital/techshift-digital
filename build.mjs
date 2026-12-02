import { cp, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

const run = (script, args = []) => {
  const result = spawnSync(process.execPath, [script, ...args], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
};

await rm('dist', { recursive: true, force: true });
await cp('public', 'dist', { recursive: true });

// Generate article listings, category pages, published article pages, localized
// editorial pages and the complete sitemap from structured article content.
run('scripts/generate-content.mjs', ['dist']);

// Regenerate the combined video inventory, manifest and all nine localized
// video listings from the two authoritative categorized source files.
run('scripts/apply-site-fixes.mjs', ['dist']);

// Apply only the three agreed presentation/accessibility corrections to build output.
run('scripts/apply-agreed-site-fixes.mjs', ['dist']);
run('qa/verify-agreed-site-fixes.mjs', ['dist']);

// Preserve the repository's existing full-site verification gate.
run('qa/verify.mjs', ['dist']);
run('qa/verify-seo-remediation.mjs', ['dist']);
run('qa/verify-publishing.mjs', ['dist']);

console.log('TechShift Digital v5.2.1 build complete: dist/');
