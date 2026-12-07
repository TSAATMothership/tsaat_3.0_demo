function refPage(group,id){
  const known={gloss:'terms',fix:'issues',keys:'shortcuts'};group=known[group]?group:'gloss';
  const tabs=Object.entries(known).map(([g,k])=>link('reference/'+g,ui(k),'seg'+(g===group?' on':''),g===group?'aria-current="page"':'')).join('');
  const records=model[group].map(item=>{
    const k=group+'.'+item+'.';
    const paragraphs=msg(k+'body').split(/\r?\n/).filter(Boolean).map(line=>`<p>${safe(line)}</p>`).join('');
    return `<details class="reference-item" id="ref-${item}" ${id===item?'open':''}><summary><span>${tx(k+'title')}</span>${icon('down',16)}</summary>${paragraphs}</details>`;
  }).join('');
  return crumb(ui('reference'))+heading(ui('guide'),ui('reference'),ui('referenceIntro'))+`<nav class="segments" aria-label="${ui('reference')}">${tabs}</nav><section class="ref-list">${records}</section>`;
}
function practice(){
  return crumb(ui('practice'))+heading(ui('guide'),ui('practice'),ui('labIntro'))+launchPanel();
}
function routeView(focus=false){
  disposeOverview();
  disposeScopeVideo();
  resetArtworkEffects();
  resetStepEffects();
  const [name='overview',id,item]=path();let page,nav=name;
  if(name==='session'){page=practice();nav='practice';}
  else if(name==='topic'&&model.topics[id]){page=topicPage(id);nav='feature-guide';}
  else if(name==='role'&&model.roles[id]){page=rolePage(id);nav='roles';}
  else if(name==='roles')page=rolesPage();
  else if(name==='reference')page=refPage(id,item);
  else if(name==='practice')page=practice(id);
  else if(name==='features')page=crumb('TSAAT Features')+ovWorkspaces();
  else if(name==='feature-guide'||name==='map'){page=featureGuidePage();nav='feature-guide';}
  else{page=overviewPage();nav='overview';}
  byId('main').innerHTML=page;
  const picker=byId('ov-workspace-picker');
  if(picker)picker.onchange=()=>{for(const panel of byId('ov-workspace-pages').children)panel.hidden=panel.dataset.ovWorkspace!==picker.value;};
  setupScopeVideo();
  setupOverview();
  linkGlossaryTerms(byId('main'));
  for(const n of document.querySelectorAll('[data-nav]')){
    if(n.dataset.nav===nav)n.setAttribute('aria-current','page');else n.removeAttribute('aria-current');
  }
  document.title=byId('main').querySelector('h1').textContent+' · '+u('brand');
  if(focus){window.scrollTo(0,0);byId('main').focus({preventScroll:true});if(name==='reference'&&item){const definition=byId('ref-'+item);definition?.scrollIntoView({block:'start'});definition?.querySelector('summary')?.focus({preventScroll:true});}}
  lastRoute=location.hash;
}
function setupSearch(){
  searchItems=[{title:overviewContent.title,category:u('guide'),icon:'overview',route:'overview',parts:[overviewContent.intro,...overviewContent.sections.flatMap(section=>[section.title,section.lead,...section.body]),...overviewContent.timeline.flatMap(item=>[item.date,item.title,item.body])]}];
  const workspacePages=overviewContent.workspaces.groups?.flatMap(group=>group.pages)||[];
  searchItems.push({title:'TSAAT Features',category:u('guide'),icon:'layers',route:'features',parts:['Phase 1 workspaces',...workspacePages.map(page=>page.label)]});
  function enter(pre,route,category,iconId,extra=[]){
    const parts=[...copy].filter(([k])=>k.startsWith(pre+'.')&&k!==pre+'.title').map(([,v])=>v.text);
    const title=msg(pre+'.title');
    searchItems.push({title,category,icon:iconId,route,parts:[...parts,...extra]});
  }
  for(const [id,t] of Object.entries(model.topics)){
    const page=workspacePages.find(entry=>entry.topic===id);
    enter('t.'+id,'topic/'+id,u(t.group),t.icon,page?[page.label,page.question,page.evidence,page.action,page.output].filter(value=>typeof value==='string'):[]);
  }
  for(const [id,r] of Object.entries(model.roles))enter('r.'+id,'role/'+id,u('roleGroup'),r.icon);
  searchItems.push({title:u('practice'),category:u('guide'),icon:'lab',route:'practice',parts:[msg('lab.catch')]});
  for(const [g,label] of [['gloss','terms'],['fix','issues'],['keys','shortcuts']])for(const id of model[g])enter(g+'.'+id,'reference/'+g+'/'+id,u(label),'book');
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
function searchDialog(){
  const d=byId('dialog');opener=document.activeElement;
  if(window.matchMedia('(max-width: 900px)').matches&&opener?.closest('#sidebar'))opener=document.querySelector('.hamb');
  setMenu(false);
  d.className='search-dialog';
  d.setAttribute('aria-labelledby','dialog-heading');
  d.innerHTML=dialogHeader(ui('search'))+`<label class="search-field">${icon('search',20)}<input id="query" type="search" autocomplete="off" placeholder="${ui('searchhint')}" aria-label="${ui('search')}"></label><div class="search-results" id="search-results" aria-label="${ui('results')}"></div>`;
  results('');d.showModal();byId('query').focus();
}
function closeDialog(){const d=byId('dialog');if(d?.open)d.close();if(opener?.isConnected)opener.focus({preventScroll:true});}
function setMenu(open){document.body.classList.toggle('menu-open',open);const b=document.querySelector('.hamb');if(b){b.setAttribute('aria-expanded',String(open));b.setAttribute('aria-label',u(open?'menuClose':'menu'));}if(open)document.querySelector('#sidebar a')?.focus();}
function applyContent(map){copy=map;shell();setupSearch();routeView();}
function download(blob,name){const a=document.createElement('a');const url=URL.createObjectURL(blob);a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
document.addEventListener('click',e=>{
  const el=e.target.closest('a,button,dialog');if(!el)return;
  if(el.matches('.skip')){e.preventDefault();byId('main').focus();return;}
  if(el.tagName==='DIALOG'){if(e.target!==el)return;const r=el.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();return;}
  if(el.hasAttribute('data-result')){closeDialog();if(el.hash===location.hash)routeView(true);}
  if(el.tagName==='A'&&el.hash&&!el.dataset.action)setMenu(false);
  if(el.tagName==='A'&&el.hash==='#overview'&&e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&document.querySelector('.overview-page')){
    e.preventDefault();overviewRuntime?.showIntroTab('what',{resetScroll:true});window.scrollTo({top:0,behavior:'instant'});byId('main').querySelector('h1')?.focus({preventScroll:true});return;
  }
  if(el.dataset.example!==undefined){exampleChoice=Number(el.dataset.example);el.closest('.example-panel').outerHTML=workedExample(path()[1]);linkGlossaryTerms(byId('main'));document.querySelector('[data-example="'+exampleChoice+'"]').focus({preventScroll:true});return;}
  switch(el.dataset.action){
    case 'menu':setMenu(!document.body.classList.contains('menu-open'));break;
    case 'close':closeDialog();break;
  }
});
document.addEventListener('input',e=>{if(e.target.id==='query')results(e.target.value);});
document.addEventListener('cancel',e=>{if(e.target.id==='dialog'){e.preventDefault();closeDialog();}},true);
document.addEventListener('keydown',e=>{
  const editing=e.target.matches('input,textarea,select,[contenteditable=true]');
  if(e.key==='/'&&!document.body.classList.contains('in-session')&&!editing&&!e.ctrlKey&&!e.metaKey&&!document.querySelector('dialog[open]')){e.preventDefault();searchDialog();}
  if(e.key==='Escape'&&document.body.classList.contains('menu-open')){setMenu(false);document.querySelector('.hamb')?.focus();}
  if(document.body.classList.contains('menu-open')&&e.key==='Tab'){
    const elems=[document.querySelector('.hamb'),...document.querySelectorAll('#sidebar a')];
    if(e.shiftKey&&document.activeElement===elems[0]){e.preventDefault();elems.at(-1).focus();}
    if(!e.shiftKey&&document.activeElement===elems.at(-1)){e.preventDefault();elems[0].focus();}
  }
  if(e.key==='Enter'&&e.target.id==='query'){const first=byId('search-results').querySelector('a');if(first){e.preventDefault();first.click();}}
});
window.addEventListener('hashchange',()=>{if(lastRoute!==location.hash){exampleChoice=0;setMenu(false);routeView(true);}});
window.matchMedia('(min-width: 901px)').addEventListener('change',e=>{if(e.matches&&copy.size)setMenu(false);});
async function start(){
  const embedded=await readBook(base64ToBytes(defaults));originalGuideText=embedded;applyContent(embedded);byId('boot').hidden=true;
  if(['http:','https:'].includes(location.protocol)){
    try{
      const url=new URL('TSAAT-Guide-Text.xlsx',location.href);
      const res=await fetch(url,{cache:'no-store'});if(!res.ok)return;
      const bytes=new Uint8Array(await res.arrayBuffer());
      if(bytesToBase64(bytes)===defaults)return;
      const parsed=await readBook(bytes);
      const searchOpen=byId('dialog').open;
      const query=byId('query')?.value||'';
      if(searchOpen)closeDialog();
      applyContent(parsed);
      if(searchOpen){
        byId('main').focus({preventScroll:true});
        searchDialog();byId('query').value=query;results(query);
      }
    }catch{/* Keep the embedded guide if the separate workbook is unavailable. */}
  }
}
start().catch(()=>{byId('boot').textContent=document.querySelector('noscript').textContent;});
})();
