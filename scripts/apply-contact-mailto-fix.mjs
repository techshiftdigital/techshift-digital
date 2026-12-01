#!/usr/bin/env node

import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE_DIR = dirname(fileURLToPath(import.meta.url));
const DEFAULT_DIST = resolve(process.argv[2] || 'dist');
const ASSET_SOURCE = join(PACKAGE_DIR, '..', 'assets', 'contact-mailto.js');
const ASSET_DESTINATION = join(DEFAULT_DIST, 'assets', 'contact-mailto.js');
const RECIPIENT = 'contact@techshiftdigital.com';

const localeCopy = {
  en: `If your email app doesn't open, copy <a href="mailto:${RECIPIENT}">${RECIPIENT}</a> and email us directly. Please include your name and message.`,
  es: `Si no se abre tu aplicación de correo, copia <a href="mailto:${RECIPIENT}">${RECIPIENT}</a> y escríbenos directamente. Incluye tu nombre y tu mensaje.`,
  'pt-br': `Se o aplicativo de e-mail não abrir, copie <a href="mailto:${RECIPIENT}">${RECIPIENT}</a> e envie um e-mail diretamente para nós. Inclua seu nome e sua mensagem.`
};
const deliveryClaim = /messages?\s+(?:are|is)\s+delivered|delivered\s+to\s+the\s+site\s+owner|message\s+(?:was|has\s+been)\s+sent|mensaje(?:s)?\s+(?:se\s+)?(?:entrega|envía|ha\s+sido\s+enviado)|mensage(?:m|ns)\s+(?:é|são|foi|foram)\s+(?:entregue|enviad[ao]s?)/i;
const oldFailureMessage = /message\s+could\s+not\s+be\s+sent|no\s+se\s+pudo\s+enviar\s+el\s+mensaje|n[aã]o\s+foi\s+poss[ií]vel\s+enviar\s+a\s+mensagem/i;

function localeFromHtml(html) {
  const lang = html.match(/<html\b[^>]*\blang\s*=\s*["']([^"']+)["']/i)?.[1]
    ?.toLowerCase()
    .replace('_', '-');
  if (lang?.startsWith('es')) return 'es';
  if (lang?.startsWith('pt')) return 'pt-br';
  return 'en';
}

function hasField(form, fieldName, fallback = '') {
  const escaped = fieldName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const byNameOrId = new RegExp(
    `<(?:input|select|textarea)\\b[^>]*(?:name|id)\\s*=\\s*["'][^"']*(?:^|[-_])?${escaped}["']`,
    'i'
  );
  return byNameOrId.test(form) || (fallback ? new RegExp(fallback, 'i').test(form) : false);
}

function isContactForm(form) {
  return (
    hasField(form, 'name', '<input\\b[^>]*autocomplete\\s*=\\s*["\']name["\']') &&
    hasField(form, 'email', '<input\\b[^>]*type\\s*=\\s*["\']email["\']') &&
    hasField(form, 'subject', '<select\\b') &&
    hasField(form, 'message', '<textarea\\b')
  );
}

function removeAttribute(tag, attribute) {
  const pattern = new RegExp(`\\s+${attribute}\\s*=\\s*(?:["'][^"']*["']|[^\\s>]+)`, 'gi');
  return tag.replace(pattern, '');
}

function prepareOpeningForm(tag, locale) {
  let output = tag;
  for (const attribute of ['action', 'method', 'enctype', 'onsubmit']) {
    output = removeAttribute(output, attribute);
  }
  output = output.replace(/\sdata-contact-mailto(?:\s*=\s*(?:["'][^"']*["']|[^\s>]+))?/gi, '');
  output = output.replace(/\sdata-contact-locale(?:\s*=\s*(?:["'][^"']*["']|[^\s>]+))?/gi, '');
  return output.replace(
    /\s*>$/,
    ` data-contact-mailto="${RECIPIENT}" data-contact-locale="${locale}">`
  );
}

function removeTurnstileMarkup(form) {
  let output = form;

  // Standard explicit and implicit Cloudflare Turnstile containers.
  output = output.replace(
    /<(?:div|section|aside|span)\b(?=[^>]*(?:class\s*=\s*["'][^"']*\bcf-turnstile\b|data-sitekey\s*=))[^>]*>[\s\S]*?<\/(?:div|section|aside|span)>/gi,
    ''
  );
  output = output.replace(
    /<(?:div|section|aside|span)\b(?=[^>]*(?:class\s*=\s*["'][^"']*\bcf-turnstile\b|data-sitekey\s*=))[^>]*\/?>/gi,
    ''
  );
  output = output.replace(
    /<input\b[^>]*name\s*=\s*["']cf-turnstile-response["'][^>]*>/gi,
    ''
  );
  return output;
}

function replaceOrAddInstruction(form, locale) {
  let replaced = false;
  let output = form.replace(
    /<(p|small|div)\b([^>]*)>([\s\S]*?)<\/\1>/gi,
    (match, tag, attributes, contents) => {
      const plain = contents.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (!deliveryClaim.test(plain) && !oldFailureMessage.test(plain)) return match;
      replaced = true;
      if (oldFailureMessage.test(plain)) return '';
      return `<${tag}${attributes} data-contact-mailto-note>${localeCopy[locale]}</${tag}>`;
    }
  );

  if (!replaced) {
    output = output.replace(
      /<\/form>\s*$/i,
      `  <p class="contact-mailto-note" data-contact-mailto-note>${localeCopy[locale]}</p>\n</form>`
    );
  }
  return output;
}

function removeLegacyInlineSubmission(html) {
  let removed = 0;
  const output = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (match, attrs, code) => {
    if (/\bsrc\s*=/i.test(attrs)) return match;
    const contactMarker = /contact[-_ ]?form|cf-turnstile|turnstile|cf-turnstile-response/i.test(code);
    const submitMarker = /addEventListener\s*\(\s*["']submit["']|onsubmit/i.test(code);
    const knownContactEndpoint = /\/api\/contact|\/contact\/submit/i.test(code);
    const genericServerCall = /\bfetch\s*\(|XMLHttpRequest/i.test(code);
    if (submitMarker && (knownContactEndpoint || (contactMarker && genericServerCall))) {
      removed += 1;
      return '';
    }
    return match;
  });
  return { html: output, removed };
}

function patchHtml(html) {
  const locale = localeFromHtml(html);
  let matchedForms = 0;
  let turnstileContainers = 0;

  let output = html.replace(/<form\b[\s\S]*?<\/form>/gi, form => {
    if (!isContactForm(form)) return form;
    matchedForms += 1;
    turnstileContainers += (form.match(/cf-turnstile|data-sitekey/gi) || []).length;

    let patched = removeTurnstileMarkup(form);
    patched = patched.replace(/<form\b[^>]*>/i, tag => prepareOpeningForm(tag, locale));
    patched = replaceOrAddInstruction(patched, locale);
    return patched;
  });

  if (matchedForms === 0) return { changed: false, html, matchedForms: 0 };

  // Remove only the official Turnstile loader from pages containing the contact form.
  output = output.replace(
    /<script\b[^>]*src\s*=\s*["']https:\/\/challenges\.cloudflare\.com\/turnstile\/v0\/api\.js[^"']*["'][^>]*>\s*<\/script>/gi,
    ''
  );

  const legacy = removeLegacyInlineSubmission(output);
  output = legacy.html;

  if (!/\/assets\/contact-mailto\.js/i.test(output)) {
    output = output.replace(
      /<\/body>/i,
      '  <script src="/assets/contact-mailto.js" defer></script>\n</body>'
    );
  }

  return {
    changed: output !== html,
    html: output,
    matchedForms,
    turnstileContainers,
    removedLegacyScripts: legacy.removed,
    locale
  };
}

async function htmlFiles(root) {
  const output = [];
  async function visit(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) await visit(path);
      else if (entry.isFile() && entry.name.endsWith('.html')) output.push(path);
    }
  }
  await visit(root);
  return output;
}

export async function applyContactMailtoFix(distDirectory = DEFAULT_DIST) {
  const root = resolve(distDirectory);
  const files = await htmlFiles(root);
  const changed = [];

  for (const path of files) {
    const before = await readFile(path, 'utf8');
    const result = patchHtml(before);
    if (!result.changed) continue;
    await writeFile(path, result.html, 'utf8');
    changed.push({ path: relative(root, path), ...result, html: undefined, changed: undefined });
  }

  if (changed.length === 0) {
    throw new Error(
      `No Contact Us form was found under ${root}. Expected one form containing name, email, subject, and message fields.`
    );
  }

  await mkdir(dirname(join(root, 'assets', 'contact-mailto.js')), { recursive: true });
  await copyFile(ASSET_SOURCE, join(root, 'assets', 'contact-mailto.js'));

  const locales = new Set(changed.map(item => item.locale));
  for (const required of ['en', 'es', 'pt-br']) {
    if (!locales.has(required)) {
      throw new Error(`Contact fix did not find the required ${required} locale.`);
    }
  }

  return { release: 'TechShift Digital contact mailto review fix', recipient: RECIPIENT, files: changed };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = await applyContactMailtoFix(DEFAULT_DIST);
  console.log(JSON.stringify(report, null, 2));
}
