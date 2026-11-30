function routeView(focus=false){
  disposeOverviewConcept();
  const nav='overview-concept-1';
  if(location.hash!=='#'+nav)history.replaceState(null,'','#'+nav);
  byId('main').innerHTML=overviewConceptPage();
  setupOverviewConcept();
  for(const n of document.querySelectorAll('[data-nav]')){
    if(n.dataset.nav===nav)n.setAttribute('aria-current','page');else n.removeAttribute('aria-current');
  }
  document.title=byId('main').querySelector('h1').textContent+' · '+u('brand');
  if(focus){window.scrollTo(0,0);byId('main').focus({preventScroll:true});}
  lastRoute=location.hash;
}
function setupSearch(){
  const concept=document.createElement('div');concept.innerHTML=overviewConceptPage();
  const conceptParts=[...concept.querySelectorAll('h2,h3,p,li')].map(node=>node.textContent);
  conceptParts.push(...c1ChapterContent.flatMap(chapter=>[chapter.title,chapter.lead,...chapter.body,...chapter.options.flatMap(option=>[option.label,option.title,option.body,...(option.frames||[]).flatMap(frame=>[frame.title,frame.body])]),...chapter.frames.flatMap(frame=>[frame.title,frame.body])]));
  searchItems=[{title:'TSAAT Overview',category:'TSAAT v2.0',icon:'layers',route:'overview-concept-1',parts:conceptParts}];
}
function results(query){
  const terms=query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  const ranked=searchItems.map(item=>{
    const title=item.title.toLocaleLowerCase(),category=item.category.toLocaleLowerCase(),all=[title,category,...item.parts].join(' ').toLocaleLowerCase();
    const score=terms.every(t=>all.includes(t))?terms.reduce((sum,t)=>sum+(title.includes(t)?8:0)+(category.includes(t)?2:0)+1,0):-1;
    const snippet=item.parts.find(p=>terms.length&&terms.some(t=>p.toLocaleLowerCase().includes(t)))||item.parts[0]||'';
    return {item,score,snippet};
  }).filter(x=>x.score>=0).sort((a,b)=>b.score-a.score);
  byId('search-results').innerHTML=ranked.length?ranked.map(({item,snippet})=>link(item.route,icon(item.icon,18)+`<span><small>${safe(item.category)}</small><strong>${safe(item.title)}</strong><p>${safe(snippet)}</p></span>${icon('chev',15)}`,'search-result','data-result')).join(''):`<p class="nothing">${ui('searchzero')}</p>`;
}
function dialogHeader(title){return `<div class="dialog-head"><h2 id="dialog-heading">${title}</h2><button data-action="close" class="icon-only" aria-label="${ui('close')}">${icon('close')}</button></div>`;}
function modal(kind){
  const d=byId('dialog');opener=document.activeElement;
  if(window.matchMedia('(max-width: 900px)').matches&&(kind==='workbook'||opener?.closest('#sidebar')))opener=document.querySelector('.hamb');
  setMenu(false);
  d.className=kind==='search'?'search-dialog':'book-dialog';
  d.setAttribute('aria-labelledby','dialog-heading');
  if(kind==='search'){
    d.innerHTML=dialogHeader(ui('search'))+`<label class="search-field">${icon('search',20)}<input id="query" type="search" autocomplete="off" placeholder="${ui('searchhint')}" aria-label="${ui('search')}"></label><div class="search-results" id="search-results" aria-label="${ui('results')}"></div>`;
    results('');d.showModal();byId('query').focus();
  }else{
    const actions=[['download','download'],['upload','upload'],['save','download']];
    const descriptions=['Download the workbook to edit shared interface labels.','Load a workbook to preview changes to shared interface labels.','Save a standalone copy with both overview sections and your current interface wording.'];
    const rows=actions.map(([a,ico],i)=>`<div class="wb-row"><span class="number">${pad(i+1)}</span><div><h3>${ui('wb'+(i+1))}</h3><p>${descriptions[i]}</p>${a==='save'?'<p>Keep the saved HTML file and the eight overview MP4 films together so the videos can play.</p>':''}<button class="button secondary" data-action="${a}">${icon(ico,15)}${ui(a)}</button></div></div>`).join('');
    d.innerHTML=dialogHeader(ui('workbook'))+`<p class="dialog-lead">The workbook updates shared interface wording. Concept 1 content is maintained separately.</p>${rows}<input type="file" id="workbook-picker" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden><div id="book-status" class="book-status" role="status">${icon('workbook',16)}<span>${ui(sourceMode)}</span></div>`;
    d.showModal();
  }
}
function closeDialog(){const d=byId('dialog');if(d?.open)d.close();if(opener?.isConnected)opener.focus({preventScroll:true});}
function setMenu(open){document.body.classList.toggle('menu-open',open);const b=document.querySelector('.hamb');if(b){b.setAttribute('aria-expanded',String(open));b.setAttribute('aria-label',u(open?'menuClose':'menu'));}if(open)document.querySelector('#sidebar a')?.focus();}
function applyContent(map,data,mode){copy=map;book=data;sourceMode=mode;shell();setupSearch();routeView();}
function download(blob,name){const a=document.createElement('a');const url=URL.createObjectURL(blob);a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function saveGuide(){
  const doc=document.documentElement.cloneNode(true);
  doc.querySelector('#workbook').textContent=book;doc.querySelector('#app').replaceChildren();
  const loading=doc.querySelector('#boot');loading.textContent=u('wait');loading.removeAttribute('hidden');
  doc.querySelector('noscript').textContent=u('dataWarning');doc.querySelector('title').textContent=u('browserTitle');doc.querySelector('body').className='';
  download(new Blob(['<!doctype html>\n'+doc.outerHTML],{type:'text/html;charset=utf-8'}),'TSAAT-User-Guide.html');
}
function state(text){const s=byId('book-status');if(s)s.textContent=text;}
async function importFile(input){
  const file=input.files[0];if(!file||workbookBusy)return;workbookBusy=true;state(u('reading'));
  try{const bytes=new Uint8Array(await file.arrayBuffer());const parsed=await readBook(bytes);const encoded=bytesToBase64(parsed.updatedBytes||bytes);closeDialog();applyContent(parsed,encoded,'imported');const trigger=document.querySelector('[data-action=workbook]');trigger.focus();modal('workbook');byId('dialog').querySelector('[data-action=save]').focus();}
  catch{state(u('failed'));input.value='';}
  finally{workbookBusy=false;}
}
document.addEventListener('click',e=>{
  const el=e.target.closest('a,button,dialog');if(!el)return;
  if(el.matches('.skip')){e.preventDefault();byId('main').focus();return;}
  if(el.tagName==='DIALOG'){if(e.target!==el)return;const r=el.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();return;}
  if(el.hasAttribute('data-result')){closeDialog();if(el.hash===location.hash)routeView(true);}
  if(el.tagName==='A'&&el.hash&&!el.dataset.action)setMenu(false);
  if(el.tagName==='A'&&el.hash==='#overview-concept-1'&&e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&document.querySelector('.concept-page')){
    e.preventDefault();c1Runtime?.showIntroTab('what',{resetScroll:true});window.scrollTo({top:0,behavior:'instant'});byId('main').querySelector('h1')?.focus({preventScroll:true});return;
  }
  switch(el.dataset.action){
    case 'menu':setMenu(!document.body.classList.contains('menu-open'));break;
    case 'search':modal('search');break;
    case 'workbook':e.preventDefault();modal('workbook');break;
    case 'close':closeDialog();break;
    case 'download':download(new Blob([base64ToBytes(book)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),'TSAAT-Guide-Text.xlsx');break;
    case 'upload':byId('workbook-picker').click();break;
    case 'save':saveGuide();break;
  }
});
document.addEventListener('input',e=>{if(e.target.id==='query')results(e.target.value);});
document.addEventListener('change',e=>{if(e.target.id==='workbook-picker')importFile(e.target);});
document.addEventListener('cancel',e=>{if(e.target.id==='dialog'){e.preventDefault();closeDialog();}},true);
document.addEventListener('keydown',e=>{
  const editing=e.target.matches('input,textarea,select,[contenteditable=true]');
  if(e.key==='/'&&!document.body.classList.contains('in-session')&&!editing&&!e.ctrlKey&&!e.metaKey&&!document.querySelector('dialog[open]')){e.preventDefault();modal('search');}
  if(e.key==='Escape'&&document.body.classList.contains('menu-open')){setMenu(false);document.querySelector('.hamb')?.focus();}
  if(document.body.classList.contains('menu-open')&&e.key==='Tab'){
    const elems=[document.querySelector('.hamb'),...document.querySelectorAll('#sidebar a')];
    if(e.shiftKey&&document.activeElement===elems[0]){e.preventDefault();elems.at(-1).focus();}
    if(!e.shiftKey&&document.activeElement===elems.at(-1)){e.preventDefault();elems[0].focus();}
  }
  if(e.key==='Enter'&&e.target.id==='query'){const first=byId('search-results').querySelector('a');if(first){e.preventDefault();first.click();}}
});
window.addEventListener('hashchange',()=>{if(lastRoute!==location.hash){setMenu(false);routeView(true);}});
window.matchMedia('(min-width: 901px)').addEventListener('change',e=>{if(e.matches&&copy.size)setMenu(false);});
async function start(){
  const embedded=await readBook(base64ToBytes(defaults));originalGuideText=embedded;applyContent(embedded,defaults,'embed');byId('boot').hidden=true;
  if(['http:','https:'].includes(location.protocol)){
    try{
      const url=new URL('TSAAT-Guide-Text.xlsx',location.href);
      const res=await fetch(url,{cache:'no-store'});if(res.status===404)return;if(!res.ok)throw Error('Workbook unavailable');
      const bytes=new Uint8Array(await res.arrayBuffer());const parsed=await readBook(bytes);
      if(sourceMode==='embed'){
        const b64=bytesToBase64(parsed.updatedBytes||bytes);
        if(b64===defaults){sourceMode='linked';const status=byId('book-status');if(status)status.textContent=u('linked');}
        else {const d=byId('dialog');const kind=d.open?(d.className==='book-dialog'?'workbook':'search'):null;const q=byId('query')?.value||'';if(kind)closeDialog();applyContent(parsed,b64,'linked');if(kind){modal(kind);if(kind==='search'){byId('query').value=q;results(q);}}}
      }
    }catch{if(sourceMode==='embed'){sourceMode='badlinked';const status=byId('book-status');if(status)status.textContent=u('badlinked');}}
  }
}
start().catch(()=>{byId('boot').textContent=document.querySelector('noscript').textContent;});
})();
