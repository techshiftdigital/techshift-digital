#!/usr/bin/env node
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(process.argv[2] || 'content/articles');
const output = path.resolve(process.argv[3] || 'content/articles-index.json');
const records = [];
async function walk(directory) {
  await mkdir(directory, {recursive:true});
  for (const entry of await readdir(directory, {withFileTypes:true})) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) await walk(full);
    else if (entry.name.endsWith('.json')) {
      const article = JSON.parse(await readFile(full, 'utf8'));
      const id = `${article.language}:${article.slug}`;
      if (records.some(item => item.id === id)) throw new Error(`Duplicate article id: ${id}`);
      if (records.some(item => item.language === article.language && item.translationKey === (article.translationKey || article.slug))) throw new Error(`Duplicate translation for ${article.translationKey || article.slug} in ${article.language}`);
      records.push({
        id,
        path:path.relative(path.dirname(output), full).replaceAll(path.sep, '/').replace(/^/, 'content/').replace(/^content\/content\//, 'content/'),
        slug:article.slug,
        title:article.title,
        status:article.status,
        language:article.language,
        translationKey:article.translationKey || article.slug,
        category:article.category,
        publishedAt:article.publishedAt,
        updatedAt:article.updatedAt,
        featured:Boolean(article.featured)
      });
    }
  }
}
await walk(root);
for (const record of records) record.path = `content/articles/${record.language === 'pt-BR' ? 'pt-br' : record.language}/${record.slug}.json`;
records.sort((a,b) => a.id.localeCompare(b.id));
await writeFile(output, `${JSON.stringify(records, null, 2)}\n`);
console.log(`Rebuilt private article index with ${records.length} record(s): ${output}`);
