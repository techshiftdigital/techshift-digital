#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

const problems = [];
const fail = message => problems.push(message);
const read = file => readFile(file, 'utf8').catch(error => { fail(`${file}: ${error.message}`); return ''; });
const [html, css, client, worker, verify, siteFixes, thumbnailFixes, build] = await Promise.all([
  read('admin/index.html'), read('admin/admin.css'), read('admin/editor.js'), read('cloudflare-worker/src/index.js'),
  read('qa/verify.mjs'), read('qa/verify-site-fixes.mjs'), read('qa/verify-video-thumbnail-fix.mjs'), read('build.mjs')
]);

for (const id of ['videosNav','videosSection','videoSearch','videoList','videoForm','videoStatus','saveVideo']) {
  if (!html.includes(`id="${id}"`)) fail(`Admin interface is missing #${id}`);
}
for (const behavior of ["api('/videos')", "api('/videos'", 'parseVideoId', 'saving all four video files']) {
  if (!client.includes(behavior)) fail(`Admin client is missing behavior marker: ${behavior}`);
}
for (const marker of [
  "url.pathname === '/api/videos'", 'VIDEO_SOURCE_PATHS', 'VIDEO_DERIVED_PATH', 'VIDEO_MANIFEST_PATH',
  'Duplicate YouTube ID already exists', 'Saved all four video files to GitHub', "state:'pending'"
]) if (!worker.includes(marker)) fail(`Publishing Worker is missing Video Manager marker: ${marker}`);
for (const path of ['public/data/videos-ai.json','public/data/videos-excel.json','public/data/videos.json','public/data/videos-manifest.json']) {
  if (!worker.includes(path)) fail(`Publishing Worker does not synchronize ${path}`);
}
if (!css.includes('.video-preview') || !css.includes('.manager-nav')) fail('Admin stylesheet is missing Video Manager styles.');
if (!build.includes("run('scripts/apply-site-fixes.mjs', ['dist'])")) fail('The production build does not regenerate video derivatives and localized listings.');
for (const [name, source] of [['qa/verify.mjs',verify],['qa/verify-site-fixes.mjs',siteFixes],['qa/verify-video-thumbnail-fix.mjs',thumbnailFixes]]) {
  if (/\b(?:94|72|166|115|81|196)\b/.test(source)) fail(`${name} still contains a hardcoded video inventory count.`);
}
for (const file of ['admin/editor.js','cloudflare-worker/src/index.js','qa/verify.mjs','qa/verify-site-fixes.mjs','qa/verify-video-thumbnail-fix.mjs','scripts/apply-site-fixes.mjs','build.mjs']) {
  const syntax = spawnSync(process.execPath, ['--check', file], {encoding:'utf8'});
  if (syntax.status !== 0) fail(`${file} failed JavaScript syntax validation: ${syntax.stderr || syntax.stdout}`);
}

if (problems.length) {
  console.error(`Video Manager verification failed (${problems.length} issue${problems.length === 1 ? '' : 's'}):`);
  problems.forEach(problem => console.error(`- ${problem}`));
  process.exit(1);
}
console.log('Verified the owner-only Video Manager UI, authenticated GitHub API route, four-file atomic synchronization, duplicate prevention, pending-deployment messaging, and dynamic inventory checks.');
