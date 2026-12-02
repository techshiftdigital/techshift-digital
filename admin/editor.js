(() => {
  'use strict';
  const cfg = window.TECHSHIFT_ADMIN || {apiBase:'/api',siteBase:'https://techshiftdigital.com'};
  let currentId = null;
  const form = document.querySelector('#articleForm');
  const blocksEl = document.querySelector('#blocks');
  const statusEl = document.querySelector('#status');
  const listEl = document.querySelector('#articleList');
  const previewFrame = document.querySelector('#previewFrame');
  const esc = (v='') => String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const setStatus = (message,type='') => {statusEl.textContent=message;statusEl.className=`status ${type}`.trim();};
  const today = () => new Date().toISOString().slice(0,10);
  const toSlug = value => value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100);
  const fileData = file => new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});
  const api = async (path='',options={}) => {const response=await fetch(`${cfg.apiBase}${path}`,{credentials:'same-origin',...options,headers:{'content-type':'application/json',...(options.headers||{})}});const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||`Request failed (${response.status})`);return result;};
  const field = (label,name,value='',type='text',extra='') => `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
  function addBlock(type,data={}){
    const wrap=document.createElement('section');wrap.className='block';wrap.dataset.type=type;
    let body='';
    if(type==='paragraph') body=`<label>Paragraph (safe inline HTML supported: strong, em, code, a)<textarea name="html" required>${esc(data.html||'')}</textarea></label>`;
    if(type==='heading') body=`<div class="block-grid">${field('Heading text','text',data.text||'')}${field('Level','level',String(data.level||2),'number','min="2" max="3"')}</div>`;
    if(type==='image') body=`<div class="block-grid">${field('Image URL','src',data.src||'')}${field('Upload image','file','','file','accept="image/jpeg,image/png,image/webp"')}${field('Alternative text','alt',data.alt||'')}${field('Caption','caption',data.caption||'')}</div>`;
    if(type==='table') body=`<label>Table — first row is the header; separate cells with tabs<textarea name="table" required>${esc(data.table||[...(data.headers?[data.headers]:[]),...(data.rows||[])].map(r=>r.join('\t')).join('\n'))}</textarea></label>`;
    if(type==='youtube') body=`<div class="block-grid">${field('YouTube URL','url',data.url||'','url')}${field('Accessible title','title',data.title||'TechShift Digital video')}</div>`;
    if(type==='list') body=`<div class="block-grid"><label>List type<select name="style"><option value="unordered"${data.style!=='ordered'?' selected':''}>Bullets</option><option value="ordered"${data.style==='ordered'?' selected':''}>Numbered</option></select></label><label>One item per line<textarea name="items">${esc((data.items||[]).join('\n'))}</textarea></label></div>`;
    wrap.innerHTML=`<div class="block-head"><strong>${esc(type)}</strong><div><button class="btn" type="button" data-move="up" aria-label="Move up">↑</button> <button class="btn" type="button" data-move="down" aria-label="Move down">↓</button> <button class="btn danger" type="button" data-remove aria-label="Remove block">Remove</button></div></div>${body}`;
    blocksEl.append(wrap);return wrap;
  }
  async function collectBlock(el){
    const type=el.dataset.type;
    if(type==='paragraph')return{type,html:el.querySelector('[name=html]').value.trim()};
    if(type==='heading')return{type,level:Number(el.querySelector('[name=level]').value)===3?3:2,text:el.querySelector('[name=text]').value.trim()};
    if(type==='youtube')return{type,url:el.querySelector('[name=url]').value.trim(),title:el.querySelector('[name=title]').value.trim()};
    if(type==='list')return{type,style:el.querySelector('[name=style]').value,items:el.querySelector('[name=items]').value.split('\n').map(v=>v.trim()).filter(Boolean)};
    if(type==='table'){const rows=el.querySelector('[name=table]').value.split('\n').map(r=>r.split('\t').map(c=>c.trim())).filter(r=>r.some(Boolean));return{type,headers:rows.shift()||[],rows};}
    if(type==='image'){const file=el.querySelector('[name=file]').files[0];return{type,src:file?await fileData(file):el.querySelector('[name=src]').value.trim(),alt:el.querySelector('[name=alt]').value.trim(),caption:el.querySelector('[name=caption]').value.trim()};}
    return null;
  }
  async function collect(status){
    if(!form.reportValidity()) throw new Error('Complete the required article fields.');
    const f=new FormData(form);const featuredFile=f.get('featuredImageFile');let featuredImage=f.get('featuredImage').trim();if(featuredFile?.size)featuredImage=await fileData(featuredFile);
    const blocks=[];for(const el of blocksEl.children){const block=await collectBlock(el);if(block)blocks.push(block);}if(!blocks.length)throw new Error('Add at least one article block.');
    return{version:1,slug:f.get('slug').trim(),status,language:f.get('language'),translationKey:f.get('translationKey').trim()||f.get('slug').trim(),title:f.get('title').trim(),seoTitle:f.get('seoTitle').trim(),description:f.get('description').trim(),excerpt:f.get('excerpt').trim(),category:f.get('category'),tags:f.get('tags').split(',').map(v=>v.trim()).filter(Boolean),featuredImage,youtube:f.get('youtube').trim(),author:{name:f.get('authorName').trim(),type:f.get('authorType'),bio:f.get('authorBio').trim()},publishedAt:f.get('publishedAt'),updatedAt:today(),featured:f.get('featured')==='on',blocks};
  }
  function load(article,announce=true){
    form.reset();blocksEl.innerHTML='';currentId=article.id||`${article.language||'en'}:${article.slug}`;
    const set=(name,value)=>{const el=form.elements[name];if(el)el.value=value??'';};
    set('title',article.title);set('slug',article.slug);set('language',article.language||'en');set('category',article.category||'artificial-intelligence');set('authorName',article.author?.name||'TechShift Digital');set('authorType',article.author?.type||'editorial');set('authorBio',article.author?.bio||'');set('publishedAt',article.publishedAt||today());set('translationKey',article.translationKey||article.slug);set('seoTitle',article.seoTitle||'');set('description',article.description||'');set('excerpt',article.excerpt||'');set('featuredImage',article.featuredImage||'/assets/hero.webp');set('youtube',article.youtube||'');set('tags',(article.tags||[]).join(', '));form.elements.featured.checked=Boolean(article.featured);(article.blocks||[]).forEach(b=>addBlock(b.type,b));document.querySelector('#editorTitle').textContent=article.title||'Edit article';if(announce)setStatus(`${article.status||'draft'} loaded.`,'ok');
  }
  function reset(){currentId=null;form.reset();blocksEl.innerHTML='';form.elements.publishedAt.value=today();form.elements.authorName.value='TechShift Digital';form.elements.authorBio.value='Practical intelligence for modern work.';form.elements.featuredImage.value='/assets/hero.webp';addBlock('heading',{level:2,text:'Introduction'});addBlock('paragraph');document.querySelector('#editorTitle').textContent='New article';setStatus('New draft ready.');}
  async function list(silent=false){if(!silent)setStatus('Loading private article index…');try{const result=await api('/articles');listEl.innerHTML='';for(const a of result.articles||[]){const b=document.createElement('button');b.type='button';b.innerHTML=`${esc(a.title)}<small>${esc(a.language)} · ${esc(a.status)} · ${esc(a.category)}</small>`;b.addEventListener('click',async()=>{try{setStatus('Loading full article…');const r=await api(`/articles?id=${encodeURIComponent(a.id)}`);load(r.article);}catch(e){setStatus(e.message,'error');}});listEl.append(b);}if(!(result.articles||[]).length)listEl.innerHTML='<p class="micro">No article records found.</p>';if(!silent)setStatus('Article index loaded; full content loads only when opened.','ok');}catch(e){listEl.innerHTML='<p class="micro">Could not load articles.</p>';setStatus(e.message,'error');}}
  async function save(state){try{setStatus(state==='published'?'Saving published state to GitHub…':'Saving private draft to GitHub…');const article=await collect(state);const result=await api('/articles',{method:'POST',body:JSON.stringify({article,originalId:currentId})});load(result.article||article,false);await list(true);const sha=result.deployment?.commitSha?` Commit ${result.deployment.commitSha.slice(0,7)}.`:'';setStatus(`${result.message||'Saved.'}${sha}`,'ok');}catch(e){setStatus(e.message,'error');}}
  const safeInline = value => String(value).replace(/<(script|style|iframe)[\s\S]*?<\/\1>/gi,'').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'');
  function preview(){collect('draft').then(a=>{const render=b=>b.type==='heading'?`<h${b.level}>${esc(b.text)}</h${b.level}>`:b.type==='paragraph'?`<p>${safeInline(b.html)}</p>`:b.type==='image'?`<figure><img src="${esc(b.src)}" alt="${esc(b.alt)}"><figcaption>${esc(b.caption)}</figcaption></figure>`:b.type==='table'?`<table><thead><tr>${b.headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`:b.type==='youtube'?`<p><strong>YouTube:</strong> ${esc(b.url)}</p>`:b.type==='list'?`<${b.style==='ordered'?'ol':'ul'}>${b.items.map(i=>`<li>${esc(i)}</li>`).join('')}</${b.style==='ordered'?'ol':'ul'}>`:'';previewFrame.srcdoc=`<!doctype html><meta charset="utf-8"><style>body{max-width:820px;margin:30px auto;padding:20px;font:17px/1.7 system-ui;color:#182235}h1{font-size:44px;line-height:1.1}h2{margin-top:40px}img{max-width:100%}table{border-collapse:collapse;width:100%}th,td{border:1px solid #aaa;padding:8px;text-align:left}a{color:#067187}</style><article><p>${esc(a.category)} · ${esc(a.publishedAt)}</p><h1>${esc(a.title)}</h1><p><strong>${esc(a.author.name)}</strong></p>${a.featuredImage?`<img src="${esc(a.featuredImage)}" alt="">`:''}${a.blocks.map(render).join('')}</article>`;}).catch(e=>setStatus(e.message,'error'));}
  document.querySelectorAll('[data-add]').forEach(b=>b.addEventListener('click',()=>{const kind=b.dataset.add;if(kind==='heading2'||kind==='heading3')addBlock('heading',{level:kind==='heading3'?3:2});else if(kind==='link')addBlock('paragraph',{html:'Add text and <a href="https://example.com/">link text</a>.'});else addBlock(kind);}));
  blocksEl.addEventListener('click',e=>{const block=e.target.closest('.block');if(!block)return;if(e.target.matches('[data-remove]'))block.remove();if(e.target.dataset.move==='up'&&block.previousElementSibling)blocksEl.insertBefore(block,block.previousElementSibling);if(e.target.dataset.move==='down'&&block.nextElementSibling)blocksEl.insertBefore(block.nextElementSibling,block);});
  form.elements.title.addEventListener('input',()=>{if(!form.elements.slug.dataset.touched)form.elements.slug.value=toSlug(form.elements.title.value);if(!form.elements.seoTitle.value)form.elements.seoTitle.value=`${form.elements.title.value} | TechShift Digital`;});form.elements.slug.addEventListener('input',()=>form.elements.slug.dataset.touched='true');
  document.querySelector('#saveDraft').addEventListener('click',()=>save('draft'));document.querySelector('#publish').addEventListener('click',()=>save('published'));document.querySelector('#unpublish').addEventListener('click',()=>save('draft'));document.querySelector('#newArticle').addEventListener('click',reset);document.querySelector('#refreshArticles').addEventListener('click',list);
  document.querySelector('#editTab').addEventListener('click',()=>{document.querySelector('#editPanel').hidden=false;document.querySelector('#previewPanel').hidden=true;document.querySelector('#editTab').setAttribute('aria-selected','true');document.querySelector('#previewTab').setAttribute('aria-selected','false');});document.querySelector('#previewTab').addEventListener('click',()=>{preview();document.querySelector('#editPanel').hidden=true;document.querySelector('#previewPanel').hidden=false;document.querySelector('#editTab').setAttribute('aria-selected','false');document.querySelector('#previewTab').setAttribute('aria-selected','true');});
  const subject=new URLSearchParams(location.search).get('new');if(subject)reset();else{reset();list();}
})();


(() => {
  'use strict';
  const cfg = window.TECHSHIFT_ADMIN || {apiBase:'/api',siteBase:'https://techshiftdigital.com'};
  const articlesSection = document.querySelector('#articlesSection');
  const videosSection = document.querySelector('#videosSection');
  const articlesNav = document.querySelector('#articlesNav');
  const videosNav = document.querySelector('#videosNav');
  const newArticle = document.querySelector('#newArticle');
  const form = document.querySelector('#videoForm');
  const listEl = document.querySelector('#videoList');
  const searchEl = document.querySelector('#videoSearch');
  const filterEl = document.querySelector('#videoFilter');
  const countEl = document.querySelector('#videoCount');
  const statusEl = document.querySelector('#videoStatus');
  const saveButton = document.querySelector('#saveVideo');
  const thumbnail = document.querySelector('#videoThumbnail');
  const preview = document.querySelector('#videoPreview');
  const previewTitle = document.querySelector('#videoPreviewTitle');
  const previewMeta = document.querySelector('#videoPreviewMeta');
  const openVideo = document.querySelector('#openVideo');
  let videos = [];
  let loaded = false;

  const escapeHtml = (value='') => String(value).replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
  const setStatus = (message, type='') => { statusEl.textContent = message; statusEl.className = `status ${type}`.trim(); };
  const api = async (path='', options={}) => {
    const response = await fetch(`${cfg.apiBase}${path}`, {
      credentials:'same-origin',
      ...options,
      headers:{'content-type':'application/json', ...(options.headers || {})}
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || `Request failed (${response.status})`);
    return result;
  };
  const parseVideoId = value => {
    const text = String(value || '').trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(text)) return text;
    try {
      const url = new URL(text);
      if (url.hostname === 'youtu.be') return url.pathname.split('/').filter(Boolean)[0] || '';
      if (/(^|\.)youtube\.com$/i.test(url.hostname)) {
        return url.searchParams.get('v') || url.pathname.match(/^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/)?.[1] || '';
      }
    } catch {}
    return '';
  };
  const canonicalUrl = id => `https://www.youtube.com/watch?v=${id}`;
  const thumbnailUrl = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

  function showSection(section) {
    const showingVideos = section === 'videos';
    articlesSection.hidden = showingVideos;
    videosSection.hidden = !showingVideos;
    newArticle.hidden = showingVideos;
    articlesNav.setAttribute('aria-pressed', String(!showingVideos));
    videosNav.setAttribute('aria-pressed', String(showingVideos));
    if (showingVideos && !loaded) loadVideos();
  }

  function updatePreview() {
    const id = parseVideoId(form.elements.url.value);
    form.elements.videoId.value = id;
    if (!id) {
      preview.hidden = true;
      openVideo.hidden = true;
      return;
    }
    const title = form.elements.title.value.trim() || 'Video preview';
    thumbnail.src = thumbnailUrl(id);
    thumbnail.alt = title;
    previewTitle.textContent = title;
    previewMeta.textContent = `${form.elements.category.value} · ${id}`;
    preview.hidden = false;
    openVideo.href = canonicalUrl(id);
    openVideo.hidden = false;
  }

  function resetVideo() {
    form.reset();
    form.elements.originalVideoId.value = '';
    form.elements.videoId.value = '';
    document.querySelector('#videoEditorTitle').textContent = 'Add video';
    preview.hidden = true;
    openVideo.hidden = true;
    setStatus('Ready to add one video.');
    form.elements.url.focus();
  }

  function loadVideo(video) {
    form.reset();
    form.elements.originalVideoId.value = video.videoId;
    form.elements.url.value = canonicalUrl(video.videoId);
    form.elements.title.value = video.title;
    form.elements.category.value = video.category;
    form.elements.videoId.value = video.videoId;
    document.querySelector('#videoEditorTitle').textContent = 'Edit video';
    updatePreview();
    setStatus(`Loaded ${video.videoId}. Changes have not been saved.`);
  }

  function renderVideos() {
    const query = searchEl.value.trim().toLowerCase();
    const category = filterEl.value;
    const matches = videos.filter(video =>
      (category === 'all' || video.category === category) &&
      (!query || video.title.toLowerCase().includes(query) || video.videoId.toLowerCase().includes(query))
    );
    listEl.innerHTML = '';
    for (const video of matches) {
      const button = document.createElement('button');
      button.type = 'button';
      button.innerHTML = `${escapeHtml(video.title)}<small>${escapeHtml(video.category)} · ${escapeHtml(video.videoId)}</small>`;
      button.addEventListener('click', () => loadVideo(video));
      listEl.append(button);
    }
    if (!matches.length) listEl.innerHTML = '<p class="micro">No matching videos.</p>';
    countEl.textContent = `Showing ${matches.length} of ${videos.length} videos.`;
  }

  async function loadVideos(silent=false) {
    if (!silent) setStatus('Loading video library from GitHub…');
    try {
      const result = await api('/videos');
      videos = Array.isArray(result.videos) ? result.videos : [];
      loaded = true;
      renderVideos();
      if (!silent) setStatus(`Loaded ${videos.length} videos from GitHub.`, 'ok');
    } catch (error) {
      listEl.innerHTML = '<p class="micro">Could not load videos.</p>';
      setStatus(error.message, 'error');
    }
  }

  async function saveVideo(event) {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const videoId = parseVideoId(form.elements.url.value);
    if (!videoId) {
      setStatus('Enter a valid YouTube watch, short, live, embed, or youtu.be URL.', 'error');
      return;
    }
    const originalVideoId = form.elements.originalVideoId.value.trim();
    saveButton.disabled = true;
    setStatus('Validating and saving all four video files to GitHub…');
    try {
      const result = await api('/videos', {
        method:'POST',
        body:JSON.stringify({
          originalVideoId,
          video:{url:form.elements.url.value.trim(), title:form.elements.title.value.trim(), category:form.elements.category.value}
        })
      });
      await loadVideos(true);
      const saved = videos.find(video => video.videoId === result.video?.videoId);
      if (saved) loadVideo(saved);
      const shortSha = result.deployment?.commitSha ? ` Commit ${result.deployment.commitSha.slice(0, 7)}.` : '';
      setStatus(`${result.message || 'Saved to GitHub.'}${shortSha}`, 'ok');
    } catch (error) {
      setStatus(error.message, 'error');
    } finally {
      saveButton.disabled = false;
    }
  }

  articlesNav.addEventListener('click', () => showSection('articles'));
  videosNav.addEventListener('click', () => showSection('videos'));
  document.querySelector('#newVideo').addEventListener('click', resetVideo);
  document.querySelector('#refreshVideos').addEventListener('click', () => loadVideos());
  searchEl.addEventListener('input', renderVideos);
  filterEl.addEventListener('change', renderVideos);
  form.elements.url.addEventListener('input', updatePreview);
  form.elements.title.addEventListener('input', updatePreview);
  form.elements.category.addEventListener('change', updatePreview);
  form.addEventListener('submit', saveVideo);
})();
