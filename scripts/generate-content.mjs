import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const target = path.resolve(process.argv[2] || 'dist');
const sourceDir = path.resolve(process.argv[3] || 'content/articles');
const site = 'https://techshiftdigital.com';
const categories = [
  ['artificial-intelligence', 'Artificial Intelligence', 'Inteligencia artificial', 'Inteligência artificial'],
  ['microsoft-copilot', 'Microsoft Copilot', 'Microsoft Copilot', 'Microsoft Copilot'],
  ['excel-productivity', 'Excel & Productivity', 'Excel y productividad', 'Excel e produtividade'],
  ['cloud-enterprise-technology', 'Cloud & Enterprise Technology', 'Nube y tecnología empresarial', 'Nuvem e tecnologia empresarial'],
  ['technology-tutorials', 'Technology Tutorials', 'Tutoriales de tecnología', 'Tutoriais de tecnologia']
];
const locales = {
  en: {prefix:'', lang:'en', name:'English', insights:'Technology insights', lead:'Practical articles, video guides and independent contributions for modern work.', latest:'Latest articles', featured:'Featured articles', categories:'Browse categories', write:'Write for Us', contact:'Contact', all:'All articles', noArticles:'No published articles are available in this section yet.', by:'By', editorial:'TechShift Digital', guest:'Guest Contributor', sponsored:'Sponsored', read:'Read article', home:'TechShift Digital home', skip:'Skip to content', menu:'Menu', tools:'Tools', resources:'Excel resources', ai:'AI & Copilot', videos:'Videos', about:'About', explore:'Explore', techshift:'TechShift', connect:'Connect', privacy:'Privacy', terms:'Terms', independent:'Independent educational resources'},
  es: {prefix:'/es', lang:'es', name:'Español', insights:'Ideas sobre tecnología', lead:'Artículos prácticos, guías en vídeo y contribuciones independientes para el trabajo moderno.', latest:'Artículos recientes', featured:'Artículos destacados', categories:'Explorar categorías', write:'Escribe para nosotros', contact:'Contacto', all:'Todos los artículos', noArticles:'Todavía no hay artículos publicados en esta sección.', by:'Por', editorial:'TechShift Digital', guest:'Colaborador invitado', sponsored:'Patrocinado', read:'Leer artículo', home:'Inicio de TechShift Digital', skip:'Saltar al contenido', menu:'Menú', tools:'Herramientas', resources:'Recursos de Excel', ai:'IA y Copilot', videos:'Vídeos', about:'Acerca de', explore:'Explorar', techshift:'TechShift', connect:'Conectar', privacy:'Privacidad', terms:'Términos', independent:'Recursos educativos independientes'},
  'pt-BR': {prefix:'/pt-br', lang:'pt-BR', name:'Português', insights:'Insights de tecnologia', lead:'Artigos práticos, guias em vídeo e contribuições independentes para o trabalho moderno.', latest:'Artigos recentes', featured:'Artigos em destaque', categories:'Explorar categorias', write:'Escreva para nós', contact:'Contato', all:'Todos os artigos', noArticles:'Ainda não há artigos publicados nesta seção.', by:'Por', editorial:'TechShift Digital', guest:'Colaborador convidado', sponsored:'Patrocinado', read:'Ler artigo', home:'Início da TechShift Digital', skip:'Ir para o conteúdo', menu:'Menu', tools:'Ferramentas', resources:'Recursos do Excel', ai:'IA e Copilot', videos:'Vídeos', about:'Sobre', explore:'Explorar', techshift:'TechShift', connect:'Conectar', privacy:'Privacidade', terms:'Termos', independent:'Recursos educacionais independentes'}
};

const esc = (value='') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const plain = (value='') => String(value).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const slugOk = value => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value || '');
const safeUrl = (value='') => {
  const v=String(value).trim();
  if (/^\/(?!\/)[A-Za-z0-9_./%-]+(?:\?[A-Za-z0-9_=&.%-]*)?$/.test(v)) return v;
  try { const u=new URL(v); return ['https:','http:'].includes(u.protocol) ? u.href : ''; } catch { return ''; }
};
const safeInline = (html='') => String(html)
  .replace(/<(script|style|iframe|object|embed)[\s\S]*?<\/\1>/gi,'')
  .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'')
  .replace(/\sstyle\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'')
  .replace(/<(?!\/?(?:a|strong|em|b|i|code|br)\b)[^>]+>/gi,'')
  .replace(/<a\b([^>]*)>/gi, (_m, attrs) => {
    const hit=attrs.match(/href\s*=\s*["']([^"']+)["']/i); const href=safeUrl(hit?.[1]||'');
    return href ? `<a href="${esc(href)}"${/^https?:/.test(href)?' target="_blank" rel="noopener noreferrer"':''}>` : '';
  });
const categoryName = (slug, lang) => categories.find(c=>c[0]===slug)?.[{en:1,es:2,'pt-BR':3}[lang]] || slug;
const articlePath = a => `${locales[a.language].prefix}/insights/${a.slug}/`;
const youtubeId = value => {
  try { const u=new URL(value); if (u.hostname==='youtu.be') return u.pathname.slice(1).split('/')[0]; if (u.hostname.endsWith('youtube.com')) return u.searchParams.get('v') || u.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1] || ''; } catch {}
  return '';
};

async function loadArticles(){
  await mkdir(sourceDir,{recursive:true});
  const files=[];
  async function walk(directory){
    for(const entry of await readdir(directory,{withFileTypes:true})){
      const full=path.join(directory,entry.name);
      if(entry.isDirectory()) await walk(full);
      else if(entry.name.endsWith('.json')) files.push(full);
    }
  }
  await walk(sourceDir);files.sort();
  const articles=[];const ids=new Set();const translations=new Set();
  for (const file of files){
    const item=JSON.parse(await readFile(file,'utf8'));const relative=path.relative(sourceDir,file);
    if (!slugOk(item.slug)) throw new Error(`${relative}: invalid slug`);
    if (!locales[item.language]) throw new Error(`${relative}: language must be en, es, or pt-BR`);
    if (!categories.some(c=>c[0]===item.category)) throw new Error(`${relative}: invalid category`);
    if (!['draft','published'].includes(item.status)) throw new Error(`${relative}: invalid status`);
    if (!item.title || !item.description || !Array.isArray(item.blocks)) throw new Error(`${relative}: missing title, description, or blocks`);
    item.translationKey=item.translationKey||item.slug;if(!slugOk(item.translationKey)) throw new Error(`${relative}: invalid translationKey`);
    item.id=`${item.language}:${item.slug}`;if(ids.has(item.id)) throw new Error(`${relative}: duplicate article id ${item.id}`);ids.add(item.id);
    const translationId=`${item.translationKey}:${item.language}`;if(translations.has(translationId)) throw new Error(`${relative}: duplicate ${item.language} translation for ${item.translationKey}`);translations.add(translationId);
    articles.push(item);
  }
  return articles;
}

const fixedAlternates = route => ({en:route,es:`/es${route}`,'pt-BR':`/pt-br${route}`});
const alternateMarkup = alternates => {
  if(!alternates) return '';
  const entries=Object.entries(alternates).filter(([,url])=>url);if(!entries.length) return '';
  const fallback=alternates.en||entries[0][1];
  return `<link rel="alternate" hreflang="x-default" href="${site}${fallback}">${entries.map(([lang,url])=>`<link rel="alternate" hreflang="${lang}" href="${site}${url}">`).join('')}`;
};
function head({title,description,url,lang,type='website',image='/assets/hero.webp',schema,alternates}){
  const absoluteImage=image.startsWith('http')?image:`${site}${image}`;
  return `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(description)}"><meta name="robots" content="index,follow"><link rel="canonical" href="${site}${url}">${alternateMarkup(alternates)}<meta name="theme-color" content="#080f1c"><meta property="og:type" content="${type}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${site}${url}"><meta property="og:image" content="${esc(absoluteImage)}"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/assets/style.css"><link rel="stylesheet" href="/assets/blog.css"><script type="application/ld+json">${JSON.stringify(schema||{'@context':'https://schema.org','@type':'WebPage',name:title,url:`${site}${url}`,inLanguage:lang,description}).replace(/</g,'\u003c')}</script><script src="/assets/site.js" defer></script>`;
}
function header(t,current='insights',languageTargets){
  const p=t.prefix;const languageRoute=current==='contact'?'/contact/':current==='write'?'/write-for-us/':'/insights/';const targets=languageTargets||fixedAlternates(languageRoute);
  const languageMenu=`<div class="language-menu"><label class="sr-only" for="language-select">Language</label><select id="language-select" data-language-select aria-label="Language"><option value="${targets.en||'/insights/'}"${t.lang==='en'?' selected':''}>English</option><option value="${targets.es||'/es/insights/'}"${t.lang==='es'?' selected':''}>Español</option><option value="${targets['pt-BR']||'/pt-br/insights/'}"${t.lang==='pt-BR'?' selected':''}>Português</option></select></div>`;
  return `<a class="skip" href="#main">${t.skip}</a><header><div class="wrap header"><a class="brand" href="${p||'/'}" aria-label="${t.home}"><b>TS</b><span>TECHSHIFT<small>DIGITAL</small></span></a><button class="navbutton" type="button" aria-expanded="false" aria-controls="navigation">${t.menu}</button><nav id="navigation" aria-label="Main navigation"><a href="${p}/tools/">${t.tools}</a><a href="${p}/resources/">${t.resources}</a><a href="${p}/ai/">${t.ai}</a><a href="${p}/insights/"${current==='insights'?' aria-current="page"':''}>${t.insights}</a><a href="${p}/videos/">${t.videos}</a><a href="${p}/about/">${t.about}</a><a class="btn youtube" href="https://www.youtube.com/@techshiftdigital" target="_blank" rel="noopener noreferrer">YouTube ↗</a>${languageMenu}</nav></div></header>`;
}

function footer(t){ const p=t.prefix; return `<footer><div class="wrap"><div class="footergrid"><div><a class="brand" href="${p||'/'}">TECHSHIFT DIGITAL</a><p>Practical intelligence for modern work. AI, Excel and technology with a clearer path from learning to application.</p></div><div><strong>${t.explore}</strong><a href="${p}/tools/">${t.tools}</a><a href="${p}/resources/">${t.resources}</a><a href="${p}/ai/">${t.ai}</a><a href="${p}/insights/">${t.insights}</a></div><div><strong>${t.techshift}</strong><a href="${p}/about/">${t.about}</a><a href="${p}/videos/">${t.videos}</a><a href="${p}/write-for-us/">${t.write}</a><a href="${p}/contact/">${t.contact}</a></div><div><strong>${t.connect}</strong><a href="https://www.youtube.com/@techshiftdigital" target="_blank" rel="noopener noreferrer">YouTube ↗</a><a href="https://www.facebook.com/profile.php?id=61569919287274" target="_blank" rel="noopener noreferrer">Facebook ↗</a></div></div><div class="footbase"><span>© 2026 TechShift Digital</span><span><a href="${p}/privacy/">${t.privacy}</a> · <a href="${p}/terms/">${t.terms}</a> · ${t.independent}</span></div></div></footer>`; }
function page(t,{title,description,url,body,current='insights',type,image,schema,alternates,languageTargets,extraHead='',extraScripts=''}){return `<!doctype html><html lang="${t.lang}"><head>${head({title,description,url,lang:t.lang,type,image,schema,alternates})}${extraHead}</head><body>${header(t,current,languageTargets||alternates)}<main id="main" class="wrap">${body}</main>${footer(t)}${extraScripts}</body></html>`;}

function card(a,t){ const url=articlePath(a); const label=a.author?.type==='guest'?t.guest:a.author?.type==='sponsored'?t.sponsored:t.editorial; return `<article class="card article-card">${a.featuredImage?`<img src="${esc(safeUrl(a.featuredImage)||'/assets/hero.webp')}" alt="" loading="lazy" width="720" height="405">`:''}<div class="card-body"><span class="tag">${esc(categoryName(a.category,a.language))}</span><h2><a href="${url}">${esc(a.title)}</a></h2><p>${esc(a.excerpt||a.description)}</p><div class="article-meta"><span>${esc(label)}</span><span>${esc(a.publishedAt||'')}</span></div><a class="textlink" href="${url}">${t.read} →</a></div></article>`; }
function renderBlock(block){
  if (block.type==='heading') return `<h${block.level===3?3:2}>${esc(block.text)}</h${block.level===3?3:2}>`;
  if (block.type==='paragraph') return `<p>${safeInline(block.html)}</p>`;
  if (block.type==='image'){ const src=safeUrl(block.src); return src?`<figure><img src="${esc(src)}" alt="${esc(block.alt||'')}" loading="lazy">${block.caption?`<figcaption>${esc(block.caption)}</figcaption>`:''}</figure>`:''; }
  if (block.type==='table' && Array.isArray(block.headers) && Array.isArray(block.rows)) return `<div class="table-wrap"><table><thead><tr>${block.headers.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${block.rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  if (block.type==='youtube'){ const id=youtubeId(block.url); return id?`<div class="video-embed"><iframe src="https://www.youtube-nocookie.com/embed/${esc(id)}" title="${esc(block.title||'YouTube video')}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>`:''; }
  if (block.type==='list' && Array.isArray(block.items)){const tag=block.style==='ordered'?'ol':'ul'; return `<${tag}>${block.items.map(i=>`<li>${safeInline(i)}</li>`).join('')}</${tag}>`;}
  return '';
}
async function put(relative,content){const file=path.join(target,relative);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,content);}

function categoryLinks(t){return categories.map(c=>`<a class="btn" href="${t.prefix}/insights/category/${c[0]}/">${esc(categoryName(c[0],t.lang))}</a>`).join('');}
async function writeListings(published){
  for (const [lang,t] of Object.entries(locales)){
    const items=published.filter(a=>a.language===lang).sort((a,b)=>String(b.publishedAt).localeCompare(String(a.publishedAt)));
    const featured=items.filter(a=>a.featured);const featuredSection=featured.length?`<section class="section"><div class="sectionhead"><div><p class="eyebrow">${t.featured}</p><h2>${t.featured}</h2></div></div><div class="grid">${featured.map(a=>card(a,t)).join('')}</div></section>`:'';
    const body=`<section class="page-hero"><p class="eyebrow">TECHSHIFT DIGITAL</p><h1>${t.insights}</h1><p class="lead">${t.lead}</p><div class="actions"><a class="btn primary" href="${t.prefix}/write-for-us/">${t.write}</a><a class="btn" href="${t.prefix}/contact/">${t.contact}</a></div></section><section class="section"><div class="sectionhead"><div><p class="eyebrow">${t.categories}</p><h2>${t.categories}</h2></div></div><div class="blog-toolbar">${categoryLinks(t)}</div></section>${featuredSection}<section class="section"><div class="sectionhead"><div><p class="eyebrow">${t.latest}</p><h2>${t.latest}</h2></div></div>${items.length?`<div class="grid">${items.map(a=>card(a,t)).join('')}</div>`:`<div class="empty-state">${t.noArticles}</div>`}</section>`;
    await put(`${t.prefix.slice(1)}${t.prefix?'/':''}insights/index.html`,page(t,{title:`${t.insights} | TechShift Digital`,description:t.lead,url:`${t.prefix}/insights/`,body,alternates:fixedAlternates('/insights/')}));
    for (const c of categories){
      const filtered=items.filter(a=>a.category===c[0]); const title=categoryName(c[0],lang); const url=`${t.prefix}/insights/category/${c[0]}/`;
      const cb=`<section class="page-hero"><p class="eyebrow"><a href="${t.prefix}/insights/">${t.insights}</a></p><h1>${esc(title)}</h1><p class="lead">${t.lead}</p></section><section class="section">${filtered.length?`<div class="grid">${filtered.map(a=>card(a,t)).join('')}</div>`:`<div class="empty-state">${t.noArticles}</div>`}</section>`;
      await put(`${t.prefix.slice(1)}${t.prefix?'/':''}insights/category/${c[0]}/index.html`,page(t,{title:`${title} | TechShift Digital`,description:`${title}: ${t.lead}`,url,body:cb,alternates:fixedAlternates(`/insights/category/${c[0]}/`)}));
    }
  }
}
async function writeArticles(published){
  const groups=new Map();for(const article of published){if(!groups.has(article.translationKey))groups.set(article.translationKey,[]);groups.get(article.translationKey).push(article);}
  for (const a of published){
    const t=locales[a.language];const url=articlePath(a);const group=groups.get(a.translationKey)||[a];const alternates=Object.fromEntries(group.map(item=>[item.language,articlePath(item)]));
    const languageTargets={en:alternates.en||'/insights/',es:alternates.es||'/es/insights/','pt-BR':alternates['pt-BR']||'/pt-br/insights/'};
    const hasYoutubeBlock=a.blocks.some(block=>block.type==='youtube'&&youtubeId(block.url)===youtubeId(a.youtube));const automaticYoutube=a.youtube&&!hasYoutubeBlock?renderBlock({type:'youtube',url:a.youtube,title:a.title}):'';
    const bodyHtml=automaticYoutube+a.blocks.map(renderBlock).join('');const author=a.author?.name||'TechShift Digital';const label=a.author?.type==='guest'?t.guest:a.author?.type==='sponsored'?t.sponsored:t.editorial;
    const schema={'@context':'https://schema.org','@type':'Article',headline:a.title,description:a.description,image:a.featuredImage?[(a.featuredImage.startsWith('http')?a.featuredImage:`${site}${a.featuredImage}`)]:undefined,datePublished:a.publishedAt,dateModified:a.updatedAt||a.publishedAt,author:{'@type':'Person',name:author},publisher:{'@type':'Organization',name:'TechShift Digital',url:site},mainEntityOfPage:`${site}${url}`,inLanguage:a.language};
    const body=`<article class="article-shell"><header class="article-header"><p class="eyebrow"><a href="${t.prefix}/insights/category/${a.category}/">${esc(categoryName(a.category,a.language))}</a></p><h1>${esc(a.title)}</h1><p class="lead">${esc(a.excerpt||a.description)}</p><div class="article-meta"><span>${t.by} ${esc(author)}</span><span class="author-type">${esc(label)}</span><span>${esc(a.publishedAt)}</span>${a.updatedAt&&a.updatedAt!==a.publishedAt?`<span>Updated ${esc(a.updatedAt)}</span>`:''}</div></header>${a.featuredImage?`<img class="article-featured" src="${esc(safeUrl(a.featuredImage)||'/assets/hero.webp')}" alt="${esc(a.featuredImageAlt||a.title)}" width="1200" height="675">`:''}<div class="article-content">${bodyHtml}</div></article>`;
    await put(`${url.slice(1)}index.html`,page(t,{title:a.seoTitle||`${a.title} | TechShift Digital`,description:a.description,url,body,type:'article',image:a.featuredImage,schema,alternates,languageTargets}));
  }
}

async function writeWriteForUs(){
 const copy={en:{title:'Write for Us',lead:'Share practical, original technology knowledge with the TechShift Digital audience.',sections:[['What we accept','Original, useful articles about artificial intelligence, Microsoft Copilot, Excel and productivity, cloud and enterprise technology, or practical technology tutorials.'],['Editorial standards','Submissions must be accurate, clearly written, relevant and created for readers—not for link placement. We may edit, fact-check or decline any submission.'],['Links and disclosure','Links must add reader value. Paid or sponsored relationships must be disclosed. Promotional, deceptive, copied and ranking-manipulation content is not accepted.'],['How to submit','Send a proposal through the Contact page and select “Guest Article Submission.” Include a working title, outline, author biography and relevant writing samples. Only TechShift Digital can publish.']]},es:{title:'Escribe para nosotros',lead:'Comparte conocimientos tecnológicos prácticos y originales con la audiencia de TechShift Digital.',sections:[['Qué aceptamos','Artículos originales y útiles sobre inteligencia artificial, Microsoft Copilot, Excel y productividad, nube y tecnología empresarial o tutoriales prácticos.'],['Estándares editoriales','Las propuestas deben ser precisas, claras y útiles. Podemos editar, verificar o rechazar cualquier envío.'],['Enlaces y divulgación','Los enlaces deben aportar valor. Las relaciones pagadas o patrocinadas deben declararse.'],['Cómo enviar','Envía una propuesta desde Contacto y selecciona “Guest Article Submission”. Solo TechShift Digital puede publicar.']]},'pt-BR':{title:'Escreva para nós',lead:'Compartilhe conhecimento tecnológico prático e original com o público da TechShift Digital.',sections:[['O que aceitamos','Artigos originais e úteis sobre inteligência artificial, Microsoft Copilot, Excel e produtividade, nuvem e tecnologia empresarial ou tutoriais práticos.'],['Padrões editoriais','As propostas devem ser precisas, claras e úteis. Podemos editar, verificar ou recusar qualquer envio.'],['Links e divulgação','Os links devem agregar valor. Relações pagas ou patrocinadas devem ser divulgadas.'],['Como enviar','Envie uma proposta pela página de Contato e selecione “Guest Article Submission”. Somente a TechShift Digital pode publicar.']]}};
 for(const [lang,t] of Object.entries(locales)){const c=copy[lang];const body=`<section class="page-hero"><p class="eyebrow">TECHSHIFT DIGITAL</p><h1>${c.title}</h1><p class="lead">${c.lead}</p><div class="actions"><a class="btn primary" href="${t.prefix}/contact/?subject=guest">${t.contact}</a><a class="btn" href="${t.prefix}/insights/">${t.insights}</a></div></section><section class="section guidelines"><div class="grid two">${c.sections.map(([h,p])=>`<article class="card"><div class="card-body"><h2>${h}</h2><p>${p}</p></div></article>`).join('')}</div></section>`;await put(`${t.prefix.slice(1)}${t.prefix?'/':''}write-for-us/index.html`,page(t,{title:`${c.title} | TechShift Digital`,description:c.lead,url:`${t.prefix}/write-for-us/`,body,current:'write',alternates:fixedAlternates('/write-for-us/')}));}
}
async function writeContacts(){
 const copy={
  en:{title:'Contact TechShift Digital',lead:'Send a general inquiry, website comment, support request, collaboration proposal or guest article pitch.',name:'Name',email:'Email',subject:'Subject',message:'Message',send:'Send message',note:'Messages are delivered to the site owner. Your email address is used only to respond to your request.',side:'Before you send',sideText:'For guest articles, review Write for Us first. Do not include passwords, private keys or sensitive personal information.',honeypot:'Leave this blank',subjects:[['General Inquiry','General Inquiry'],['Website Feedback','Website Feedback'],['Technical Support','Technical Support'],['Guest Article Submission','Guest Article Submission'],['Advertising & Sponsorship','Advertising & Sponsorship'],['Business Collaboration','Business Collaboration'],['Other','Other']]},
  es:{title:'Contacta con TechShift Digital',lead:'Envía una consulta, comentario, solicitud de soporte, propuesta de colaboración o idea para un artículo invitado.',name:'Nombre',email:'Correo electrónico',subject:'Asunto',message:'Mensaje',send:'Enviar mensaje',note:'Los mensajes se envían al propietario del sitio. Tu correo solo se usa para responder.',side:'Antes de enviar',sideText:'Para artículos invitados, revisa Escribe para nosotros. No incluyas contraseñas ni información sensible.',honeypot:'Deja este campo vacío',subjects:[['General Inquiry','Consulta general'],['Website Feedback','Comentarios sobre el sitio web'],['Technical Support','Soporte técnico'],['Guest Article Submission','Envío de artículo invitado'],['Advertising & Sponsorship','Publicidad y patrocinio'],['Business Collaboration','Colaboración empresarial'],['Other','Otro']]},
  'pt-BR':{title:'Entre em contato com a TechShift Digital',lead:'Envie uma dúvida, comentário, solicitação de suporte, proposta de colaboração ou artigo convidado.',name:'Nome',email:'E-mail',subject:'Assunto',message:'Mensagem',send:'Enviar mensagem',note:'As mensagens são entregues ao proprietário do site. Seu e-mail é usado apenas para responder.',side:'Antes de enviar',sideText:'Para artigos convidados, leia Escreva para nós. Não inclua senhas ou informações confidenciais.',honeypot:'Deixe este campo em branco',subjects:[['General Inquiry','Consulta geral'],['Website Feedback','Comentários sobre o site'],['Technical Support','Suporte técnico'],['Guest Article Submission','Envio de artigo convidado'],['Advertising & Sponsorship','Publicidade e patrocínio'],['Business Collaboration','Colaboração empresarial'],['Other','Outro']]}
 };
 for(const [lang,t] of Object.entries(locales)){const c=copy[lang];const body=`<section class="page-hero"><p class="eyebrow">TECHSHIFT DIGITAL</p><h1>${c.title}</h1><p class="lead">${c.lead}</p></section><section class="section contact-layout"><form class="contact-form" data-contact-form><div class="fields"><label>${c.name}<input name="name" autocomplete="name" maxlength="100" required></label><label>${c.email}<input type="email" name="email" autocomplete="email" maxlength="200" required></label></div><label>${c.subject}<select name="subject" required>${c.subjects.map(([value,label])=>`<option value="${esc(value)}">${esc(label)}</option>`).join('')}</select></label><label>${c.message}<textarea name="message" minlength="20" maxlength="5000" required></textarea></label><label class="honeypot" aria-hidden="true">${c.honeypot}<input name="company" tabindex="-1" autocomplete="off"></label><div class="cf-turnstile" data-theme="dark"></div><button class="btn primary" type="submit">${c.send}</button><p class="micro">${c.note}</p><p class="form-status" data-form-status aria-live="polite"></p></form><aside class="card"><div class="card-body"><h2>${c.side}</h2><p>${c.sideText}</p><a class="textlink" href="${t.prefix}/write-for-us/">${t.write} →</a></div></aside></section>`;await put(`${t.prefix.slice(1)}${t.prefix?'/':''}contact/index.html`,page(t,{title:`${c.title} | TechShift Digital`,description:c.lead,url:`${t.prefix}/contact/`,body,current:'contact',alternates:fixedAlternates('/contact/'),extraHead:'<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>',extraScripts:'<script src="/assets/contact-config.js"></script><script src="/assets/contact.js"></script>'}));}
}

async function writeData(published){const safe=published.map(a=>({slug:a.slug,language:a.language,translationKey:a.translationKey,title:a.title,description:a.description,excerpt:a.excerpt||a.description,category:a.category,tags:a.tags||[],featuredImage:a.featuredImage||'',youtube:a.youtube||'',author:a.author||{},publishedAt:a.publishedAt||'',updatedAt:a.updatedAt||'',featured:Boolean(a.featured),url:articlePath(a)}));await put('data/articles.json',JSON.stringify(safe,null,2)+'\n');}

async function writeSitemap(published){
  const files=[];async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){const full=path.join(dir,e.name);if(e.isDirectory())await walk(full);else if(e.name==='index.html')files.push(full);}}await walk(target);files.sort();
  const articleByUrl=new Map(published.map(article=>[articlePath(article),article]));const groups=new Map();for(const article of published){if(!groups.has(article.translationKey))groups.set(article.translationKey,[]);groups.get(article.translationKey).push(article);}
  const entries=[];const exists=async file=>{try{await readFile(file);return true;}catch{return false;}};
  for(const file of files){
    const rel=path.relative(target,file).replaceAll(path.sep,'/').replace(/index\.html$/,'');const url=`/${rel}`.replace(/\/+/g,'/');const article=articleByUrl.get(url);let alternates={};
    if(article){for(const translated of groups.get(article.translationKey)||[])alternates[translated.language]=articlePath(translated);}
    else{const noLocale=url.replace(/^\/(es|pt-br)(?=\/)/,'');const enPath=path.join(target,noLocale.slice(1),'index.html');const esPath=path.join(target,'es',noLocale.slice(1),'index.html');const ptPath=path.join(target,'pt-br',noLocale.slice(1),'index.html');if(await exists(enPath))alternates.en=noLocale;if(await exists(esPath))alternates.es=`/es${noLocale}`;if(await exists(ptPath))alternates['pt-BR']=`/pt-br${noLocale}`;}
    const values=Object.values(alternates);const fallback=alternates.en||values[0]||url;const links=[`<xhtml:link rel="alternate" hreflang="x-default" href="${site}${fallback}"/>`,...Object.entries(alternates).map(([lang,href])=>`<xhtml:link rel="alternate" hreflang="${lang}" href="${site}${href}"/>`)].join('');entries.push(`<url><loc>${site}${url}</loc>${links}</url>`);
  }
  await writeFile(path.join(target,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>\n`);
}


const articles=await loadArticles();const published=articles.filter(a=>a.status==='published');await mkdir(target,{recursive:true});await writeListings(published);await writeArticles(published);await writeWriteForUs();await writeContacts();await writeData(published);await writeSitemap(published);console.log(`Generated ${published.length} published article(s), ${categories.length*3} category pages, and localized editorial pages in ${target}`);
