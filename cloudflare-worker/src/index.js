import { EmailMessage } from 'cloudflare:email';

const INDEX_PATH = 'content/articles-index.json';
const ADMIN_ORIGIN = 'https://admin.techshiftdigital.com';
const CONTACT_ORIGINS = new Set(['https://techshiftdigital.com', 'https://www.techshiftdigital.com']);
const TURNSTILE_ACTION = 'contact';
const slugOk = value => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value || '');
const categories = new Set(['artificial-intelligence','microsoft-copilot','excel-productivity','cloud-enterprise-technology','technology-tutorials']);
const languages = new Set(['en','es','pt-BR']);
const accessKeysByDomain = new Map();

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: {'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff', ...headers}
});
const cleanHeader = value => String(value || '').replace(/[\r\n]+/g, ' ').trim();
const cleanText = (value, max) => String(value || '').replace(/\0/g, '').trim().slice(0, max);
const base64ToText = value => decodeURIComponent(escape(atob(String(value || '').replace(/\n/g, ''))));
const bytesToBase64 = bytes => {
  let out = '';
  const source = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < source.length; i += 32768) out += String.fromCharCode(...source.subarray(i, i + 32768));
  return btoa(out);
};
const textToBase64 = value => bytesToBase64(new TextEncoder().encode(value));
const localeDirectory = language => language === 'pt-BR' ? 'pt-br' : language;
const articleId = article => `${article.language}:${article.slug}`;
const articlePath = article => `content/articles/${localeDirectory(article.language)}/${article.slug}.json`;
const publicArticleUrl = article => `https://techshiftdigital.com${article.language === 'en' ? '' : article.language === 'es' ? '/es' : '/pt-br'}/insights/${article.slug}/`;
const githubBase = env => `https://api.github.com/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}`;
const githubHeaders = env => ({authorization:`Bearer ${env.GITHUB_TOKEN}`,'user-agent':'TechShift-Publisher/5.2.1','x-github-api-version':'2022-11-28',accept:'application/vnd.github+json'});

async function github(env, url, options = {}) {
  const response = await fetch(`${githubBase(env)}${url}`, {...options, headers:{...githubHeaders(env), ...(options.headers || {})}});
  if (response.status === 404) return null;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`GitHub ${response.status}: ${body.message || 'request failed'}`);
  return body;
}
async function getFile(env, filePath) {
  return github(env, `/contents/${filePath.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(env.GITHUB_BRANCH || 'main')}`);
}
async function loadIndex(env) {
  const file = await getFile(env, INDEX_PATH);
  if (!file) return [];
  const parsed = JSON.parse(base64ToText(file.content));
  if (!Array.isArray(parsed)) throw new Error('The private article index is invalid.');
  return parsed;
}
function indexEntry(article) {
  return {
    id: articleId(article),
    path: articlePath(article),
    slug: article.slug,
    title: article.title,
    status: article.status,
    language: article.language,
    translationKey: article.translationKey,
    category: article.category,
    publishedAt: article.publishedAt,
    updatedAt: article.updatedAt,
    featured: Boolean(article.featured)
  };
}
function parseDataUrl(value) {
  const match = String(value || '').match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const raw = atob(match[2]);
  if (raw.length > 5 * 1024 * 1024) throw new Error('Each image must be 5 MB or smaller.');
  return {mime:match[1], bytes:Uint8Array.from(raw, character => character.charCodeAt(0))};
}
async function prepareImages(article) {
  const writes = [];
  let number = 0;
  const replace = async value => {
    const parsed = parseDataUrl(value);
    if (!parsed) return value;
    if (writes.length >= 20) throw new Error('Upload no more than 20 new images in one save.');
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', parsed.bytes));
    const hash = Array.from(digest).slice(0, 10).map(value => value.toString(16).padStart(2, '0')).join('');
    const extension = parsed.mime === 'image/png' ? 'png' : parsed.mime === 'image/webp' ? 'webp' : 'jpg';
    const path = `public/uploads/articles/${localeDirectory(article.language)}/${article.slug}/${hash}-${number++}.${extension}`;
    writes.push({path, bytes:parsed.bytes});
    return `/${path.slice('public/'.length)}`;
  };
  article.featuredImage = await replace(article.featuredImage);
  for (const block of article.blocks) if (block.type === 'image') block.src = await replace(block.src);
  return writes;
}
function validateArticle(article) {
  if (!article || article.version !== 1) throw new Error('Unsupported article format.');
  if (!slugOk(article.slug)) throw new Error('Use a lowercase hyphenated slug.');
  if (!['draft','published'].includes(article.status)) throw new Error('Invalid article status.');
  if (!languages.has(article.language)) throw new Error('Invalid language.');
  if (!categories.has(article.category)) throw new Error('Invalid category.');
  if (!cleanText(article.title, 120) || !cleanText(article.description, 170) || !Array.isArray(article.blocks) || !article.blocks.length) throw new Error('Title, description and article blocks are required.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(article.publishedAt || '')) throw new Error('A valid publication date is required.');
  if (article.author?.type === 'guest' && !cleanText(article.author?.name, 100)) throw new Error('A guest author name is required.');
}
function sanitizeArticle(input) {
  const article = structuredClone(input);
  validateArticle(article);
  article.title = cleanText(article.title, 120);
  article.seoTitle = cleanText(article.seoTitle || `${article.title} | TechShift Digital`, 70);
  article.description = cleanText(article.description, 170);
  article.excerpt = cleanText(article.excerpt || article.description, 300);
  article.translationKey = cleanText(article.translationKey || article.slug, 100);
  if (!slugOk(article.translationKey)) throw new Error('Translation key must be lowercase and hyphenated.');
  article.youtube = cleanText(article.youtube, 500);
  article.tags = (article.tags || []).map(value => cleanText(value, 40)).filter(Boolean).slice(0, 12);
  article.author = {name:cleanText(article.author?.name || 'TechShift Digital', 100), type:['editorial','guest','sponsored'].includes(article.author?.type) ? article.author.type : 'editorial', bio:cleanText(article.author?.bio, 500)};
  article.featured = Boolean(article.featured);
  article.updatedAt = new Date().toISOString().slice(0, 10);
  article.blocks = article.blocks.slice(0, 250).map(block => {
    const type = block.type;
    if (type === 'heading') return {type, level:Number(block.level) === 3 ? 3 : 2, text:cleanText(block.text, 200)};
    if (type === 'paragraph') return {type, html:cleanText(block.html, 20000)};
    if (type === 'image') return {type, src:cleanText(block.src, 8_000_000), alt:cleanText(block.alt, 200), caption:cleanText(block.caption, 300)};
    if (type === 'youtube') return {type, url:cleanText(block.url, 500), title:cleanText(block.title, 200)};
    if (type === 'list') return {type, style:block.style === 'ordered' ? 'ordered' : 'unordered', items:(block.items || []).map(value => cleanText(value, 1000)).filter(Boolean).slice(0, 100)};
    if (type === 'table') return {type, headers:(block.headers || []).map(value => cleanText(value, 300)).slice(0, 12), rows:(block.rows || []).slice(0, 100).map(row => (row || []).map(value => cleanText(value, 2000)).slice(0, 12))};
    throw new Error(`Unsupported block type: ${type}`);
  });
  article.id = articleId(article);
  return article;
}
function teamDomain(env) {
  return String(env.ACCESS_TEAM_DOMAIN || '').trim().replace(/^https?:\/\//, '').replace(/\/$/, '');
}
const base64UrlBytes = value => {
  const padded=String(value||'').replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(String(value||'').length/4)*4,'=');
  return Uint8Array.from(atob(padded),character=>character.charCodeAt(0));
};
const base64UrlJson = value => JSON.parse(new TextDecoder().decode(base64UrlBytes(value)));
async function accessKeys(domain){
  const cached=accessKeysByDomain.get(domain);if(cached&&cached.expires>Date.now())return cached.keys;
  const response=await fetch(`https://${domain}/cdn-cgi/access/certs`,{headers:{accept:'application/json'}});if(!response.ok)throw new Error('Could not retrieve Cloudflare Access signing keys.');
  const body=await response.json();if(!Array.isArray(body.keys)||!body.keys.length)throw new Error('Cloudflare Access returned no signing keys.');
  accessKeysByDomain.set(domain,{keys:body.keys,expires:Date.now()+10*60*1000});return body.keys;
}
async function verifyAccessJwt(token,domain,audience){
  const parts=String(token).split('.');if(parts.length!==3)throw new Error('Malformed token.');
  const header=base64UrlJson(parts[0]);const payload=base64UrlJson(parts[1]);if(header.alg!=='RS256'||!header.kid)throw new Error('Unsupported token algorithm.');
  const keys=await accessKeys(domain);const jwk=keys.find(key=>key.kid===header.kid);if(!jwk)throw new Error('Unknown token signing key.');
  const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  const valid=await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,base64UrlBytes(parts[2]),new TextEncoder().encode(`${parts[0]}.${parts[1]}`));if(!valid)throw new Error('Invalid token signature.');
  const now=Math.floor(Date.now()/1000);if(!payload.exp||payload.exp<=now||Number(payload.nbf||0)>now)throw new Error('Expired or inactive token.');
  if(String(payload.iss||'').replace(/\/$/,'')!==`https://${domain}`)throw new Error('Incorrect token issuer.');
  const audiences=Array.isArray(payload.aud)?payload.aud:[payload.aud];if(!audiences.includes(audience))throw new Error('Incorrect token audience.');
  return payload;
}
async function requireAdmin(request, env) {
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) throw new Response('Cloudflare Access authentication required.', {status:401});
  const domain = teamDomain(env);
  if (!domain || domain.startsWith('REPLACE_') || !env.ACCESS_AUD || String(env.ACCESS_AUD).startsWith('REPLACE_')) throw new Response('Cloudflare Access verification is not configured.', {status:503});
  let payload;try{payload=await verifyAccessJwt(token,domain,env.ACCESS_AUD);}catch{throw new Response('Cloudflare Access token verification failed.', {status:401});}
  const email = String(payload.email || '').toLowerCase();
  if (!env.ADMIN_EMAIL || String(env.ADMIN_EMAIL).startsWith('REPLACE_') || email !== String(env.ADMIN_EMAIL).toLowerCase()) throw new Response('Owner authorization required.', {status:403});
  return payload;
}

function requireAdminOrigin(request) {
  const origin = request.headers.get('Origin');
  if (request.method !== 'GET' && origin !== ADMIN_ORIGIN) throw new Response('Origin not allowed.', {status:403});
  if (origin && origin !== ADMIN_ORIGIN) throw new Response('Origin not allowed.', {status:403});
}
function requireContactOrigin(request) {
  const origin = request.headers.get('Origin');
  if (!origin || !CONTACT_ORIGINS.has(origin)) throw new Response('Origin not allowed.', {status:403});
}
function turnstileHostnames(env) {
  return new Set(String(env.TURNSTILE_HOSTNAMES || '').split(',').map(value => value.trim().toLowerCase()).filter(Boolean));
}
async function verifyTurnstile(request, env, token) {
  const expectedHostnames = turnstileHostnames(env);
  const secret = String(env.TURNSTILE_SECRET_KEY || '');
  if (!secret || secret.startsWith('REPLACE_') || expectedHostnames.size === 0) {
    throw new Response(JSON.stringify({error:'Turnstile is not configured.', code:'not_configured'}), {status:503, headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
  }
  if (typeof token !== 'string' || token.length === 0 || token.length > 2048) return false;
  const ip = request.headers.get('CF-Connecting-IP') || '';
  let checked;
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method:'POST',
      headers:{'content-type':'application/x-www-form-urlencoded'},
      signal:AbortSignal.timeout(10_000),
      body:new URLSearchParams({secret, response:token, remoteip:ip})
    });
    if (!response.ok) throw new Error(`siteverify ${response.status}`);
    checked = await response.json();
  } catch {
    throw new Response(JSON.stringify({error:'The security service is temporarily unavailable.', code:'service_unavailable'}), {status:503, headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
  }
  return checked.success === true && checked.action === TURNSTILE_ACTION && expectedHostnames.has(String(checked.hostname || '').toLowerCase());
}
async function createBlob(env, value, encoding = 'utf-8') {
  const content = encoding === 'base64' ? bytesToBase64(value) : value;
  const blob = await github(env, '/git/blobs', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({content, encoding})});
  return blob.sha;
}
async function commitArticleAndIndex(env, article, index, imageWrites, oldPath) {
  const branch = env.GITHUB_BRANCH || 'main';
  const refPath = `/git/ref/heads/${branch.split('/').map(encodeURIComponent).join('/')}`;
  const ref = await github(env, refPath);
  if (!ref?.object?.sha) throw new Error('Could not resolve the configured GitHub branch.');
  const baseSha = ref.object.sha;
  const baseCommit = await github(env, `/git/commits/${encodeURIComponent(baseSha)}`);
  if (!baseCommit?.tree?.sha) throw new Error('Could not resolve the configured branch tree.');
  const tree = [];
  for (const image of imageWrites) tree.push({path:image.path, mode:'100644', type:'blob', sha:await createBlob(env, image.bytes, 'base64')});
  tree.push({path:articlePath(article), mode:'100644', type:'blob', sha:await createBlob(env, `${JSON.stringify(article, null, 2)}\n`)});
  tree.push({path:INDEX_PATH, mode:'100644', type:'blob', sha:await createBlob(env, `${JSON.stringify(index, null, 2)}\n`)});
  if (oldPath && oldPath !== articlePath(article)) tree.push({path:oldPath, mode:'100644', type:'blob', sha:null});
  const createdTree = await github(env, '/git/trees', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({base_tree:baseCommit.tree.sha, tree})});
  const commit = await github(env, '/git/commits', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({message:`${article.status}(${article.id}): ${article.title}`, tree:createdTree.sha, parents:[baseSha]})});
  await github(env, refPath, {method:'PATCH', headers:{'content-type':'application/json'}, body:JSON.stringify({sha:commit.sha, force:false})});
  return commit.sha;
}
async function articles(request, env) {
  requireAdminOrigin(request);
  await requireAdmin(request, env);
  if (!env.GITHUB_TOKEN) return json({error:'GITHUB_TOKEN is not configured.'}, 503);
  const url = new URL(request.url);
  if (request.method === 'GET') {
    const id = url.searchParams.get('id');
    if (id) {
      const index = await loadIndex(env);
      const entry = index.find(item => item.id === id);
      if (!entry || !entry.path || !entry.path.startsWith('content/articles/')) return json({error:'Article not found.'}, 404);
      const file = await getFile(env, entry.path);
      if (!file) return json({error:'Article file is missing from GitHub. Rebuild the private index.'}, 409);
      return json({article:JSON.parse(base64ToText(file.content))});
    }
    const index = await loadIndex(env);
    const articles = index.map(({id,slug,title,status,language,translationKey,category,publishedAt,updatedAt,featured}) => ({id,slug,title,status,language,translationKey,category,publishedAt,updatedAt,featured})).sort((a,b) => String(b.updatedAt).localeCompare(String(a.updatedAt)) || a.title.localeCompare(b.title));
    return json({articles, source:'private-index', requestProfile:{githubRequests:1, fullArticlesLoaded:0}});
  }
  if (request.method === 'POST') {
    const body = await request.json().catch(() => null);
    let article;
    try { article = sanitizeArticle(body?.article); } catch (error) { return json({error:error.message}, 400); }
    const currentIndex = await loadIndex(env);
    const originalId = cleanText(body?.originalId, 220);
    const oldEntry = originalId ? currentIndex.find(item => item.id === originalId) : currentIndex.find(item => item.id === article.id);
    const translationConflict = currentIndex.find(item => item.id !== (oldEntry?.id || '') && item.language === article.language && item.translationKey === article.translationKey);
    if (translationConflict) return json({error:'This translation key already has an article in the selected language.'}, 409);
    const imageWrites = await prepareImages(article);
    const nextIndex = currentIndex.filter(item => item.id !== article.id && item.id !== oldEntry?.id);
    nextIndex.push(indexEntry(article));
    nextIndex.sort((a,b) => a.id.localeCompare(b.id));
    const commitSha = await commitArticleAndIndex(env, article, nextIndex, imageWrites, oldEntry?.path);
    const deployment = article.status === 'published'
      ? {state:'pending', commitSha, publicUrl:publicArticleUrl(article), message:'Saved to GitHub. Cloudflare deployment is pending; verify a successful build and the public URL before treating this article as live.'}
      : {state:'not-public', commitSha, publicUrl:null, message:'Draft saved privately in GitHub. Draft content and metadata are excluded from the public build.'};
    return json({article, deployment, message:deployment.message});
  }
  return json({error:'Method not allowed.'}, 405, {allow:'GET, POST'});
}
async function contact(request, env) {
  requireContactOrigin(request);
  if (request.method !== 'POST') return json({error:'Method not allowed.', code:'method_not_allowed'}, 405, {allow:'POST'});
  const body = await request.json().catch(() => null);
  if (!body) return json({error:'Invalid request.', code:'invalid_request'}, 400);
  if (body.company) return json({ok:true});
  const name = cleanText(body.name, 100), email = cleanText(body.email, 200), subject = cleanText(body.subject, 100), message = cleanText(body.message, 5000), token = cleanText(body['cf-turnstile-response'], 2049);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 20) return json({error:'Complete all required fields.', code:'validation_failed'}, 400);
  if (!await verifyTurnstile(request, env, token)) return json({error:'Security check failed.', code:'turnstile_failed'}, 400);
  if (!env.CONTACT_EMAIL || !env.CONTACT_TO || String(env.CONTACT_TO).startsWith('REPLACE_') || !env.CONTACT_FROM) return json({error:'Contact delivery is not configured.', code:'not_configured'}, 503);
  const reference = `ts-${crypto.randomUUID()}`;
  const raw = [`From: TechShift Website <${cleanHeader(env.CONTACT_FROM)}>`,`To: ${cleanHeader(env.CONTACT_TO)}`,`Reply-To: ${cleanHeader(email)}`,`Subject: [TechShift Contact] ${cleanHeader(subject)}`,`Message-ID: <${crypto.randomUUID()}@techshiftdigital.com>`,'MIME-Version: 1.0','Content-Type: text/plain; charset="UTF-8"','',`Name: ${name}`,`Email: ${email}`,`Subject: ${subject}`,'',message,'',`Reference: ${reference}`].join('\r\n');
  await env.CONTACT_EMAIL.send(new EmailMessage(env.CONTACT_FROM, env.CONTACT_TO, raw));
  return json({ok:true});
}
export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url);
      if (url.pathname === '/api/articles') return await articles(request, env);
      if (url.pathname === '/api/contact') return await contact(request, env);
      return json({error:'Not found.', code:'not_found'}, 404);
    } catch (error) {
      if (error instanceof Response) return error;
      console.error(error);
      return json({error:'The service could not complete the request.', code:'service_unavailable'}, 500);
    }
  }
};
