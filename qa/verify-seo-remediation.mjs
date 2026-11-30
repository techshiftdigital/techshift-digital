#!/usr/bin/env node
import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const target = path.resolve(process.argv[2] || 'public');
const problems = [];
const fail = (message) => problems.push(message);
const exists = async (file) => { try { await access(file); return true; } catch { return false; } };
const list = async (dir, ext, out = []) => {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await list(full, ext, out);
    else if (!ext || entry.name.endsWith(ext)) out.push(full);
  }
  return out;
};
const locales = [
  { key: 'en', prefix: '', lang: 'en' },
  { key: 'es', prefix: '/es', lang: 'es' },
  { key: 'pt-br', prefix: '/pt-br', lang: 'pt-BR' },
];
const route = (prefix, slug) => `${prefix}/tools/${slug}/`;
const url = (prefix, slug) => `https://techshiftdigital.com${route(prefix, slug)}`;
const tools = JSON.parse(await readFile(path.join(target, 'data', 'tools.json'), 'utf8'));
if (!Array.isArray(tools) || tools.length !== 75) fail(`Expected 75 tool definitions; found ${Array.isArray(tools) ? tools.length : 'invalid data'}`);
if (new Set(tools.map((tool) => tool.slug)).size !== tools.length) fail('Tool slugs are not unique');

const genericPhrases = [
  'A practical browser-based utility for quick checks',
  'Enter the source values carefully.',
  'Can I use the result in professional work?',
  'Why might Excel show a different result?',
];
const localeLeaks = [
  'The method used by this tool is',
  'Keep the source values and units',
  'This example demonstrates the sequence',
  'Use this workbook approach',
  'Format percentage results as Percentage',
  'Skip to content',
  'Main navigation',
  'Independent educational resources',
  'Practical intelligence for modern work',
];

for (const tool of tools) {
  for (const locale of locales) {
    const rel = route(locale.prefix, tool.slug);
    const file = path.join(target, rel.slice(1), 'index.html');
    if (!await exists(file)) { fail(`Missing tool page: ${rel}`); continue; }
    const html = await readFile(file, 'utf8');
    if (!new RegExp(`<html[^>]+lang=["']${locale.lang}["']`, 'i').test(html)) fail(`${rel}: incorrect html lang`);
    if ((html.match(/<h1\b/gi) || []).length !== 1) fail(`${rel}: expected exactly one H1`);
    const metaTag = [...html.matchAll(/<meta\b[^>]*>/gi)].map((match) => match[0]).find((tag) => /\bname=["']description["']/i.test(tag));
    const description = metaTag?.match(/\bcontent=["']([^"']*)/i)?.[1] || '';
    if (!description) fail(`${rel}: missing meta description`);
    if (description.length > 160) fail(`${rel}: meta description is ${description.length} characters`);
    const canonicalTag = [...html.matchAll(/<link\b[^>]*>/gi)].map((match) => match[0]).find((tag) => /\brel=["']canonical["']/i.test(tag));
    const canonical = canonicalTag?.match(/\bhref=["']([^"']+)/i)?.[1];
    if (canonical !== url(locale.prefix, tool.slug)) fail(`${rel}: canonical mismatch`);
    for (const hreflang of ['en', 'es', 'pt-BR', 'x-default']) {
      if (!new RegExp(`<link[^>]+hreflang=["']${hreflang.replace('-', '\\-')}["']`, 'i').test(html)) fail(`${rel}: missing ${hreflang} alternate`);
    }
    for (const phrase of genericPhrases) if (html.includes(phrase)) fail(`${rel}: retained generic boilerplate: ${phrase}`);
    if (locale.key !== 'en') for (const phrase of localeLeaks) if (html.includes(phrase)) fail(`${rel}: retained English localization leak: ${phrase}`);
    for (const match of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      try { JSON.parse(match[1]); } catch (error) { fail(`${rel}: invalid JSON-LD: ${error.message}`); }
    }
    if (!html.includes('FAQPage')) fail(`${rel}: missing FAQ structured data`);
  }
}

const notFound = await readFile(path.join(target, '404.html'), 'utf8');
const robotsTag = [...notFound.matchAll(/<meta\b[^>]*>/gi)].map((match) => match[0]).find((tag) => /\bname=["']robots["']/i.test(tag));
if (!robotsTag || !/\bcontent=["']noindex,follow["']/i.test(robotsTag)) fail('404.html must use noindex,follow');
if (/<link\s+rel=["'](?:canonical|alternate)["']/i.test(notFound)) fail('404.html must not declare canonical or hreflang links');
if (/application\/ld\+json/i.test(notFound)) fail('404.html must not declare WebPage structured data');

const redirects = await readFile(path.join(target, '_redirects'), 'utf8');
const redirectMap = new Map(redirects.split(/\r?\n/).map((line) => line.trim().split(/\s+/)).filter((x) => x.length >= 3).map(([from, to, status]) => [from, { to, status }]));
const historical = {
  'percentage-difference-calculator':'restore','random-number-generator':'restore','countdown-calculator':'restore','electricity-cost-calculator':'restore','weighted-average-calculator':'restore','unit-price-calculator':'restore','fuel-cost-calculator':'restore','roman-numeral-converter':'restore','text-case-converter':'case-converter','json-formatter-validator':'json-formatter','days-until-calculator':'restore','average-median-mode-calculator':'restore','fraction-calculator':'restore','scientific-notation-calculator':'restore','meeting-cost-calculator':'restore','calorie-bmr-calculator':'restore','inflation-calculator':'restore','pace-calculator':'restore','loan-calculator':'loan-payment','simple-interest-calculator':'simple-interest','aspect-ratio-calculator':'aspect-ratio','qr-code-generator':'restore','productivity-improvement-calculator':'restore','standard-deviation-calculator':'restore','number-base-converter':'restore','salary-calculator':'salary-increase','password-strength-checker':'restore','break-even-calculator':'break-even','margin-markup-calculator':'markup-calculator','bmi-calculator':'restore','retirement-savings-calculator':'restore','unix-timestamp-converter':'unix-timestamp','discount':'discount-calculator','sip-calculator':'restore','compound-interest-calculator':'compound-interest','time-zone-converter':'restore','word-counter':'word-character-counter',
};
for (const [oldSlug, action] of Object.entries(historical)) {
  for (const locale of locales) {
    const oldRoute = route(locale.prefix, oldSlug);
    if (action === 'restore') {
      if (!await exists(path.join(target, oldRoute.slice(1), 'index.html'))) fail(`Historical route not restored: ${oldRoute}`);
    } else {
      const rule = redirectMap.get(oldRoute);
      if (!rule || rule.to !== route(locale.prefix, action) || rule.status !== '301') fail(`Missing locale-preserving 301: ${oldRoute}`);
    }
  }
}
if (redirectMap.get('/insights/excel-percentage-change/')?.to !== '/tools/percentage-change/') fail('Missing Excel percentage change migration redirect');

const sitemap = await readFile(path.join(target, 'sitemap.xml'), 'utf8');
const htmlFiles = await list(target, '.html');
const indexableCount = htmlFiles.filter((file) => path.basename(file) === 'index.html').length;
const locCount = (sitemap.match(/<loc>/g) || []).length;
const xDefaultCount = (sitemap.match(/hreflang=["']x-default["']/g) || []).length;
if (locCount !== indexableCount) fail(`Sitemap has ${locCount} URLs; expected ${indexableCount}`);
if (xDefaultCount !== indexableCount) fail(`Sitemap has ${xDefaultCount} x-default links; expected ${indexableCount}`);
if (sitemap.includes('/404/')) fail('Sitemap must exclude the 404 page');

// Internal route integrity: every root-relative HTML link must resolve to a file, a directory index, or a configured redirect.
for (const file of htmlFiles) {
  const html = await readFile(file, 'utf8');
  for (const match of html.matchAll(/href=["'](\/[^"'#?]*)/gi)) {
    const href = match[1];
    if (href.startsWith('//')) continue;
    const candidate = href.endsWith('/') ? path.join(target, href.slice(1), 'index.html') : path.join(target, href.slice(1));
    if (!await exists(candidate) && !redirectMap.has(href)) fail(`${path.relative(target, file)}: broken internal link ${href}`);
  }
}

if (problems.length) {
  console.error(`SEO verification failed (${problems.length} issues):`);
  problems.slice(0, 200).forEach((problem) => console.error(`- ${problem}`));
  if (problems.length > 200) console.error(`- …and ${problems.length - 200} more`);
  process.exit(1);
}
console.log(`SEO verification passed: ${tools.length} tools × 3 locales, historical URL continuity, localized copy, sitemap and internal links.`);
