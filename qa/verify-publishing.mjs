#!/usr/bin/env node

import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const target=path.resolve(process.argv[2]||'dist');const root=path.resolve('.');const problems=[];const fail=message=>problems.push(message);const exists=async file=>{try{await access(file);return true}catch{return false}};

const categories=['artificial-intelligence','microsoft-copilot','excel-productivity','cloud-enterprise-technology','technology-tutorials'];const prefixes=['','es','pt-br'];
const editorial=[];
for(const prefix of prefixes){const base=prefix?`${prefix}/`:'';for(const rel of [`${base}insights/index.html`,`${base}write-for-us/index.html`,`${base}contact/index.html`])editorial.push(rel);for(const category of categories)editorial.push(`${base}insights/category/${category}/index.html`);}

for(const rel of editorial){if(!await exists(path.join(target,rel))){fail(`Missing ${rel}`);continue;}const html=await readFile(path.join(target,rel),'utf8');for(const lang of ['x-default','en','es','pt-BR'])if(!html.includes(`hreflang="${lang}"`))fail(`${rel} missing HTML hreflang ${lang}`);}

const enContact=await readFile(path.join(target,'contact/index.html'),'utf8');for(const marker of ['data-contact-form','Guest Article Submission','cf-turnstile','/assets/contact-config.js'])if(!enContact.includes(marker))fail(`Contact page missing ${marker}`);
const esContact=await readFile(path.join(target,'es/contact/index.html'),'utf8');for(const marker of ['Consulta general','Comentarios sobre el sitio web','Envío de artículo invitado'])if(!esContact.includes(marker))fail(`Spanish Contact missing ${marker}`);
const ptContact=await readFile(path.join(target,'pt-br/contact/index.html'),'utf8');for(const marker of ['Consulta geral','Comentários sobre o site','Envio de artigo convidado'])if(!ptContact.includes(marker))fail(`Portuguese Contact missing ${marker}`);
const contactJs=await readFile(path.join(target,'assets/contact.js'),'utf8');for(const marker of ['Enviando…','Tu mensaje se ha enviado','Sua mensagem foi enviada','turnstile_failed'])if(!contactJs.includes(marker))fail(`Localized Contact runtime missing ${marker}`);
const contactConfig=await readFile(path.join(target,'assets/contact-config.js'),'utf8');for(const marker of ["endpoint: '/api/contact'","turnstileSiteKey: '0x4AAAAAAGai_EcewmXIHt7I'"])if(!contactConfig.includes(marker))fail(`Contact configuration is missing ${marker}`);

const insights=await readFile(path.join(target,'insights/index.html'),'utf8');for(const category of categories)if(!insights.includes(`/insights/category/${category}/`))fail(`Insights page missing category ${category}`);
const publicData=JSON.parse(await readFile(path.join(target,'data/articles.json'),'utf8'));if(!Array.isArray(publicData))fail('Public article data is not an array');if(publicData.some(article=>article.status==='draft'||article.url===null))fail('Draft metadata leaked into the public article data');if(await exists(path.join(target,'insights/replace-with-your-article-slug/index.html')))fail('Draft article was published');if(await exists(path.join(target,'content')))fail('Private content directory was copied into the public build');

for(const rel of ['admin/index.html','admin/editor.js','admin/admin.css','admin/config.js','admin/_headers','cloudflare-worker/src/index.js','cloudflare-worker/wrangler.toml','cloudflare-worker/package.json','content/articles-index.json','content/articles/en/replace-with-your-article-slug.json'])if(!await exists(path.join(root,rel)))fail(`Package missing ${rel}`);

const workerPackage=JSON.parse(await readFile(path.join(root,'cloudflare-worker/package.json'),'utf8'));if(!workerPackage.scripts?.deploy?.includes('wrangler@4.55.0'))fail('Worker deploy command is not pinned');
const worker=await readFile(path.join(root,'cloudflare-worker/src/index.js'),'utf8');for(const marker of ['Cf-Access-Jwt-Assertion','verifyAccessJwt','crypto.subtle.verify','ADMIN_EMAIL','ACCESS_AUD','ACCESS_TEAM_DOMAIN','GITHUB_TOKEN','TURNSTILE_SECRET_KEY','TURNSTILE_HOSTNAMES','TURNSTILE_ACTION','AbortSignal.timeout(10_000)','checked.action === TURNSTILE_ACTION','CONTACT_EMAIL','content/articles-index.json','/git/trees','/git/refs/heads/','advanceBranch','The new commit is not reachable from the configured GitHub branch.','fullArticlesLoaded:0'])if(!worker.includes(marker))fail(`Worker missing ${marker}`);
const editor=await readFile(path.join(root,'admin/editor.js'),'utf8');for(const marker of ['articles?id=','originalId','result.deployment','full content loads only when opened'])if(!editor.includes(marker))fail(`Admin editor missing ${marker}`);
const privateIndex=JSON.parse(await readFile(path.join(root,'content/articles-index.json'),'utf8'));if(!Array.isArray(privateIndex)||!privateIndex.some(article=>article.status==='draft'))fail('Private article index does not include the example draft');

const allText=[];async function walkSource(directory){for(const entry of await readdir(directory,{withFileTypes:true})){if(['dist','admin-dist','node_modules'].includes(entry.name))continue;const file=path.join(directory,entry.name);if(entry.isDirectory())await walkSource(file);else if(/\.(?:js|mjs|json|toml|md|html|txt)$/.test(entry.name))allText.push(await readFile(file,'utf8'));}}await walkSource(root);const joined=allText.join('\n');if(/gh[ps]_[A-Za-z0-9]{30,}/.test(joined))fail('A GitHub token appears to be committed');

const sitemap=await readFile(path.join(target,'sitemap.xml'),'utf8');let count=0;async function countIndexes(directory){for(const entry of await readdir(directory,{withFileTypes:true})){const file=path.join(directory,entry.name);if(entry.isDirectory())await countIndexes(file);else if(entry.name==='index.html')count++;}}await countIndexes(target);if((sitemap.match(/<loc>/g)||[]).length!==count)fail('Sitemap count does not match indexable pages');

if(editorial.length!==24)fail(`Expected 24 generated editorial pages, found ${editorial.length}`);
if(problems.length){console.error(`Publishing verification failed (${problems.length}):`);for(const problem of problems)console.error(`- ${problem}`);process.exit(1);}console.log(`Publishing verification passed: 24 editorial pages with HTML hreflang, localized Contact flow, private drafts/index, cryptographic Access markers, bounded listing, and ${count} sitemap URLs.`);
