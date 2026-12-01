#!/usr/bin/env node

import { access, readFile, readdir } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';

const dist = resolve(process.argv[2] || 'dist');
const recipient = 'contact@techshiftdigital.com';

async function collectHtml(root) {
  const files = [];
  async function visit(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) await visit(path);
      else if (entry.isFile() && entry.name.endsWith('.html')) files.push(path);
    }
  }
  await visit(root);
  return files;
}

function fail(message) {
  throw new Error(`Contact mailto verification failed: ${message}`);
}

const pages = [];
for (const path of await collectHtml(dist)) {
  const html = await readFile(path, 'utf8');
  if (!/data-contact-mailto\s*=\s*["']contact@techshiftdigital\.com["']/i.test(html)) continue;
  pages.push({ path, html });
}

if (pages.length !== 3) {
  fail(`expected exactly 3 localized contact pages, found ${pages.length}`);
}

const localeCounts = { en: 0, es: 0, 'pt-br': 0 };
for (const { path, html } of pages) {
  const lang = html.match(/<html\b[^>]*lang\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase() || 'en';
  const locale = lang.startsWith('es') ? 'es' : lang.startsWith('pt') ? 'pt-br' : 'en';
  localeCounts[locale] += 1;

  const form = html.match(/<form\b[^>]*data-contact-mailto[\s\S]*?<\/form>/i)?.[0];
  if (!form) fail(`${relative(dist, path)} has no patched contact form`);

  for (const field of ['name', 'email', 'subject', 'message']) {
    if (!new RegExp(`(?:name|id)\\s*=\\s*["'][^"']*${field}["']`, 'i').test(form)) {
      fail(`${relative(dist, path)} lost the ${field} field`);
    }
  }

  if (/\baction\s*=|\bmethod\s*=|\bonsubmit\s*=/i.test(form.match(/<form\b[^>]*>/i)?.[0] || '')) {
    fail(`${relative(dist, path)} still declares a server-side form submission`);
  }
  if (/cf-turnstile|cf-turnstile-response|challenges\.cloudflare\.com\/turnstile/i.test(html)) {
    fail(`${relative(dist, path)} still contains Turnstile`);
  }
  if (/\/api\/contact|\/contact\/submit/i.test(html)) {
    fail(`${relative(dist, path)} still references a contact submission endpoint`);
  }
  if (/message\s+(?:was|has\s+been)\s+sent|messages?\s+(?:are|is)\s+delivered/i.test(html)) {
    fail(`${relative(dist, path)} still claims that the site sent or delivered a message`);
  }
  if (!/\/assets\/contact-mailto\.js/i.test(html)) {
    fail(`${relative(dist, path)} does not load the mailto handler`);
  }
}

for (const [locale, count] of Object.entries(localeCounts)) {
  if (count !== 1) fail(`expected one ${locale} contact page, found ${count}`);
}

const assetPath = join(dist, 'assets', 'contact-mailto.js');
await access(assetPath);
const asset = await readFile(assetPath, 'utf8');
if (!asset.includes(`const RECIPIENT = '${recipient}'`)) fail('mailto handler has the wrong recipient');
if (!asset.includes('encodeURIComponent(subject)')) fail('mailto subject is not URL-encoded');
if (!asset.includes('encodeURIComponent(body)')) fail('mailto body is not URL-encoded');
if (!asset.includes("document.addEventListener('submit', submitAsMailto, true)")) {
  fail('mailto handler does not block legacy submission handlers in the capture phase');
}
if (/sent successfully|message sent|delivery succeeded/i.test(asset)) {
  fail('mailto handler contains a delivery-success claim');
}

console.log(
  JSON.stringify(
    {
      verification: 'passed',
      recipient,
      localizedContactPages: pages.map(page => relative(dist, page.path)),
      preservedFields: ['Name', 'Email', 'Subject', 'Message'],
      serverSubmission: false,
      turnstile: false,
      successClaim: false
    },
    null,
    2
  )
);
