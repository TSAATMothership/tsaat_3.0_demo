'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),guideUrl=pathToFileURL(path.join(root,'guide/TSAAT-User-Guide.html')).href;
const output=path.join(root,'build/test-results');fs.mkdirSync(output,{recursive:true});
const mainChapters=['what','origins','terrain','investigate','process','benefits'];
const processSteps=['discovery','evidence','modelling','compliance','remediation'];
const chapters=[...mainChapters.slice(0,5),...processSteps,'benefits'];
const stories=['noncompliance','process',...processSteps];
const frames=['introduction','terrain','investigate','process',...processSteps,'benefits'];
(async()=>{
 const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome',headless:true});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:1100},offline:true,reducedMotion:'reduce',acceptDownloads:true});
  const errors=[],requests=[];
  context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  context.on('request',r=>{if(/^https?:/i.test(r.url()))requests.push(r.url());});
  const page=await context.newPage();
  const originalReady=()=>page.locator('.overview-page:not(.concept-page)').waitFor();
  const conceptReady=()=>page.getByRole('heading',{level:1,name:'TSAAT Overview Concept 1',exact:true}).waitFor();
  const assertNavigation=async()=>{
   assert.deepEqual(await page.locator('#sidebar nav a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))),['#overview','#overview-concept-1']);
   assert.equal(await page.locator('#practice-app,#pdf-runtime').count(),0,'Retired application payloads remain embedded');
   assert.equal(await page.locator('a').evaluateAll(nodes=>nodes.some(n=>/^#(?:feature-guide|map|topic|roles?|practice|session|reference)(?:\/|$)/.test(n.getAttribute('href')||''))),false,'A guide link leads to a retired feature');
  };
  const assertUniqueIds=async()=>assert.deepEqual(await page.locator('[id]').evaluateAll(nodes=>{const seen=new Set();return nodes.map(n=>n.id).filter(id=>{if(seen.has(id))return true;seen.add(id);return false;});}),[],'Duplicate DOM IDs');
  const settleProcessNav=()=>page.locator('.c1-process-subnav').evaluate(async row=>{await Promise.all(row.getAnimations().map(animation=>animation.finished.catch(()=>{})));await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
  const jump=async id=>{
   if(await page.locator('#ov-chapter-select').isVisible())await page.locator('#ov-chapter-select').selectOption(id);
   else{
    if(processSteps.includes(id)&&await page.locator('.c1-process-subnav').getAttribute('aria-hidden')==='true'){
     await page.locator('.ov-rail-track [data-ov-jump="process"]').click();await settleProcessNav();
    }
    await page.locator(`.ov-rail [data-ov-jump="${id}"]`).click();
   }
   await page.waitForFunction(id=>document.querySelector('.concept-page').dataset.activeChapter===id,id);
   await settleProcessNav();
  };
  const assertAligned=async id=>{
   await settleProcessNav();
   const alignment=await page.evaluate(id=>{const n=document.querySelector('#ov-'+id),section=n.closest('.ov-introduction')||n.querySelector('[data-ov-frame]')||n,rail=document.querySelector('.ov-rail').getBoundingClientRect();return {gap:Math.abs(section.getBoundingClientRect().top-rail.bottom),header:rail.top-document.querySelector('.topbar').getBoundingClientRect().bottom};},id);
   assert.ok(alignment.gap<=1.1,'Chapter does not align below navigation: '+id+' ('+alignment.gap+')');
   assert.equal(alignment.header,18,'Chapter navigation moved relative to the top bar');
   assert.equal(await page.locator('#ov-chapter-select').inputValue(),id);
   const child=processSteps.includes(id);
   assert.equal(await page.locator('.ov-rail-track [aria-current="step"]').getAttribute('data-ov-jump'),child?'process':id);
   assert.deepEqual(await page.locator('.c1-process-subnav [aria-current="step"]').evaluateAll(nodes=>nodes.map(n=>n.dataset.ovJump)),child?[id]:[]);
   const number=child?'05.'+(processSteps.indexOf(id)+1):String(mainChapters.indexOf(id)+1).padStart(2,'0');
   assert.equal((await page.locator('[data-ov-chapter-count]').textContent()).trim(),number+' / 06');
  };
  const assertProcessNav=async open=>{
   const row=page.locator('.c1-process-subnav');
   assert.equal(await page.locator('.ov-rail-track [data-ov-jump="process"]').getAttribute('aria-expanded'),String(open));
   assert.equal(await row.getAttribute('aria-hidden'),String(!open));
   assert.equal(await row.evaluate(node=>node.inert),!open,'Collapsed process navigation must be inert');
   const state=await row.evaluate(node=>{const style=getComputedStyle(node);return {height:node.getBoundingClientRect().height,opacity:Number(style.opacity),visibility:style.visibility,pointer:style.pointerEvents};});
   assert.equal(state.opacity,open?1:0);assert.equal(state.visibility,open?'visible':'hidden');
   if(open){assert.ok(state.height>20);assert.notEqual(state.pointer,'none');}
   else{
    assert.ok(state.height<=1,'Closed process navigation still reserves row height');assert.equal(state.pointer,'none');
    await page.locator('.ov-rail-track [data-ov-jump="benefits"]').focus();
    assert.equal(await row.evaluate(node=>{for(const button of node.querySelectorAll('button')){button.focus();if(node.contains(document.activeElement))return false;}return true;}),true,'Hidden child navigation can receive keyboard focus');
    await page.keyboard.press('Tab');assert.equal(await row.evaluate(node=>node.contains(document.activeElement)),false,'Tab entered the hidden process navigation');
   }
  };
  const sampleProcessNavTransition=id=>page.evaluate(async target=>{
   const row=document.querySelector('.c1-process-subnav'),before=row.getBoundingClientRect().height;
   document.querySelector(`.ov-rail-track [data-ov-jump="${target}"]`).click();
   const inactive=row.inert&&row.getAttribute('aria-hidden')==='true';let sample;
   for(let frame=0;frame<30;frame++){
    await new Promise(resolve=>requestAnimationFrame(resolve));const style=getComputedStyle(row);
    sample={before,height:row.getBoundingClientRect().height,opacity:Number(style.opacity),y:new DOMMatrixReadOnly(style.transform).m42,animations:row.getAnimations().length,inactive};
    if(sample.opacity>0&&sample.opacity<1)return sample;
   }
   return sample;
  },id);
  const assertFrames=async(width,desktop=false)=>{
   const metrics=await page.locator('[data-ov-frame]').evaluateAll(nodes=>nodes.map(n=>({id:n.dataset.ovFrame,height:n.getBoundingClientRect().height,width:n.clientWidth,scrollWidth:n.scrollWidth,scrollHeight:n.scrollHeight,clientHeight:n.clientHeight})));
   assert.deepEqual(metrics.map(n=>n.id),frames);
   for(const m of metrics){assert.equal(m.height,870,m.id+' frame height at '+width);assert.ok(m.scrollWidth<=m.width,m.id+' horizontal overflow at '+width);if(desktop)assert.ok(m.scrollHeight<=m.clientHeight,m.id+' content exceeds desktop frame');}
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Page horizontal overflow at '+width);
  };
  const assertHeroTextBounds=async width=>{
   await jump('what');
   const clipped=await page.locator('#ov-what svg.c1-hero-diagram').evaluate(svg=>{
    const viewport=svg.getBoundingClientRect();return [...svg.querySelectorAll('text')].flatMap(text=>{
     const box=text.getBoundingClientRect();if(!box.width||!box.height)return [];
     return box.left<viewport.left-.75||box.top<viewport.top-.75||box.right>viewport.right+.75||box.bottom>viewport.bottom+.75?[text.textContent]:[];
    });
   });
   assert.deepEqual(clipped,[],'Hero text extends beyond the rendered SVG at '+width+'px');
  };
  const assertHeroMotion=async paused=>{
   await page.waitForFunction(expected=>document.querySelector('.concept-page').classList.contains('c1-hero-paused')===expected,paused);
   const states=await page.locator('#ov-what svg.c1-hero-diagram').evaluate(svg=>svg.getAnimations({subtree:true}).map(animation=>animation.playState));
   if(paused)assert.ok(states.every(state=>state!=='running'),'Hero animation continued while paused or hidden');
   else assert.ok(states.includes('running'),'The visible hero has no active animation');
  };

  await page.goto(guideUrl);await originalReady();await assertNavigation();
  const preserved=await page.evaluate(()=>({origins:document.querySelector('#ov-origins').innerHTML,terrain:document.querySelector('#ov-terrain').innerHTML}));
  const originalHero=await page.locator('#ov-what .ov-hero-visual').innerHTML();
  for(const route of ['feature-guide','map','topic/scope','roles','role/ict','practice','session','reference/gloss/ict']){
   await page.goto(guideUrl+'#'+route);await originalReady();await page.waitForURL(guideUrl+'#overview');
   assert.equal(await page.locator('.feature-guide,.role-banner,.ref-list,.launch-panel,#lab-launch').count(),0,'Retired route rendered: '+route);
  }
  await page.locator('#main').focus();await page.keyboard.press('/');await page.locator('#query').waitFor();
  assert.deepEqual(await page.locator('#search-results a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))),['#overview','#overview-concept-1']);
  await page.locator('#query').fill('OS support');
  assert.ok((await page.locator('#search-results a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')))).includes('#overview-concept-1'),'Search excludes the software compliance content');
  await page.locator('#query').fill('Concept 1');await page.keyboard.press('Enter');await conceptReady();await assertNavigation();await assertUniqueIds();
  await settleProcessNav();await assertProcessNav(false);
  assert.deepEqual(await page.locator('[data-ov-section]').evaluateAll(nodes=>nodes.map(n=>n.dataset.ovSection)),chapters);
  assert.deepEqual(await page.locator('.ov-rail-track [data-ov-jump]').evaluateAll(nodes=>nodes.map(n=>n.dataset.ovJump)),mainChapters);
  assert.deepEqual(await page.locator('.c1-process-subnav [data-ov-jump]').evaluateAll(nodes=>nodes.map(n=>n.dataset.ovJump)),processSteps);
  assert.deepEqual(await page.locator('#ov-chapter-select option').evaluateAll(nodes=>nodes.map(n=>n.value)),chapters);
  assert.deepEqual(await page.locator('#ov-chapter-select optgroup option').evaluateAll(nodes=>nodes.map(n=>n.value)),['process',...processSteps]);
  assert.match(await page.locator('.ov-rail [data-ov-jump="evidence"]').textContent(),/05\.2/);
  assert.match(await page.locator('.ov-rail [data-ov-jump="modelling"]').textContent(),/05\.3/);
  assert.deepEqual(await page.locator('#ov-process [data-ov-section]').evaluateAll(nodes=>nodes.map(n=>n.dataset.ovSection)),processSteps);
  assert.equal(await page.locator('#ov-title-process').evaluate(node=>node.tagName),'H2');
  for(const id of processSteps)assert.equal(await page.locator('#ov-title-'+id).evaluate(node=>node.tagName),'H3','A process subsection does not have a nested heading');
  assert.deepEqual(await page.locator('#ov-what .ov-process-step>span').allTextContents(),['Discovery','Evidence','ICT System Modelling','Compliance','Remediation/Investigation']);
  assert.equal(await page.locator('#ov-shadow,#ov-services,#ov-reporting,#ov-vulnerabilities').count(),0,'A removed chapter remains in Concept 1');
  assert.equal(await page.locator('[data-ov-risk-device],[data-ov-risk],[data-ov-subsection="vulnerabilities"]').count(),0,'Standalone vulnerability controls remain in Concept 1');
  assert.equal(await page.locator('#ov-title-investigate').innerText(),'TSAAT\'s objective is to help reduce the threat surface area of critical ICT Systems');
  assert.deepEqual(await page.locator('.c1-workbench').evaluateAll(nodes=>nodes.map(n=>n.dataset.c1Story)),stories);
  assert.deepEqual(await page.evaluate(()=>({origins:document.querySelector('#ov-origins').innerHTML,terrain:document.querySelector('#ov-terrain').innerHTML})),preserved,'Origins or cyber terrain changed from the existing Overview');
  assert.match(await page.locator('#ov-what').innerText(),/ICT system/i);
  assert.match(await page.locator('#ov-what').innerText(),/v2\.0/i);
  assert.doesNotMatch(await page.locator('#ov-what .ov-hero-visual').innerText(),/mission service|business service|shadow IT/i);
  const hero=page.locator('#ov-what svg.c1-hero-diagram'),heroText=await hero.textContent();
  assert.equal(await hero.getAttribute('role'),'img');
  assert.ok((await hero.getAttribute('aria-label')||'').length>20,'The combined hero needs an accessible explanation');
  assert.deepEqual(await hero.locator('[data-c1-hero-node]').evaluateAll(nodes=>nodes.map(node=>node.dataset.c1HeroNode).sort()),['action','assets','compliance','coverage','evidence','finding','sam','software','system','tsaat']);
  for(const concept of [/TSAAT/i,/server/i,/software/i,/vulnerabilit|finding/i,/coverage gap|unknown/i,/ICT system/i,/Production/i,/Test/i,/Evidence/i,/Compliance/i,/Owner|action/i,/24\s*(?:h|hours)/i])assert.match(heroText,concept,'The merged hero is missing part of the assessment story');
  assert.match(await hero.locator('[data-c1-hero-node="sam"]').textContent(),/Software Asset Management/i);
  assert.match(await hero.locator('[data-c1-hero-node="sam"]').textContent(),/\bSAM\b/);
  assert.match(await hero.locator('[data-c1-hero-node="assets"]').textContent(),/Asset Management/i);
  assert.doesNotMatch((await hero.getAttribute('aria-label'))+' '+heroText,/\bnetworks?\b/i,'The replaced Networks node remains in the Concept1 hero');
  assert.doesNotMatch(heroText,/mission service|business service/i);
  await assertHeroTextBounds(1440);
  await assertHeroMotion(true);

  // The floating header reveals its children only for TSAAT Process and its subsections.
  await jump('process');await assertProcessNav(true);await assertAligned('process');
  assert.equal(await page.locator('.c1-process-subnav').evaluate(row=>row.getAnimations().length),0,'Reduced motion should reveal process navigation immediately');
  await jump('evidence');await assertProcessNav(true);await assertAligned('evidence');
  await jump('terrain');await assertProcessNav(false);await assertAligned('terrain');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForFunction(()=>document.querySelector('.concept-page').dataset.motion==='active');await settleProcessNav();
  const opening=await sampleProcessNavTransition('process');
  assert.ok(opening.animations>0,'Opening process navigation has no soft transition');
  assert.ok(opening.opacity>0&&opening.opacity<1,'The process navigation did not fade in: '+JSON.stringify(opening));
  assert.ok(opening.y<0,'The process navigation did not slide in');
  assert.ok(opening.height>opening.before,'The process navigation did not expand');
  await settleProcessNav();await assertProcessNav(true);await assertAligned('process');
  const closing=await sampleProcessNavTransition('terrain');
  assert.equal(closing.inactive,true,'Closing navigation did not immediately disable its child controls');
  assert.ok(closing.opacity>0&&closing.opacity<1,'The process navigation did not fade out');
  assert.ok(closing.y<0&&closing.height<closing.before,'The process navigation did not slide and collapse');
  await settleProcessNav();await assertProcessNav(false);await assertAligned('terrain');
  await page.evaluate(async()=>{for(const id of ['process','terrain','process','benefits']){document.querySelector(`.ov-rail-track [data-ov-jump="${id}"]`).click();await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));}});
  await settleProcessNav();await assertProcessNav(false);await assertAligned('benefits');
  await jump('process');await assertProcessNav(true);await assertAligned('process');
  await assertHeroMotion(true);
  await jump('what');await assertHeroMotion(false);
  await page.locator('[data-ov-motion]').click();await assertHeroMotion(true);
  await page.locator('[data-ov-motion]').click();await assertHeroMotion(false);
  await page.locator('[data-action="search"]').click();await page.locator('#query').waitFor();await assertHeroMotion(true);
  await page.keyboard.press('Escape');await assertHeroMotion(false);
  const heroExpand=page.locator('[data-ov-expand="what"]');await heroExpand.click();await assertHeroMotion(true);
  assert.equal(await page.locator('#ov-diagram-canvas svg.c1-hero-diagram').textContent(),heroText,'Expanded hero changed its assessment story');
  assert.equal(await page.locator('#ov-diagram-canvas svg.c1-hero-diagram').evaluate(svg=>svg.getAnimations({subtree:true}).some(animation=>animation.playState==='running')),false,'Expanded hero should be static for inspection');
  await page.keyboard.press('Escape');assert.equal(await heroExpand.evaluate(node=>node===document.activeElement),true);await assertHeroMotion(false);
  await jump('origins');await assertHeroMotion(true);
  await jump('what');await assertHeroMotion(false);
  await page.emulateMedia({reducedMotion:'reduce'});await assertHeroMotion(true);

  // The history tab retains its story, keyboard behaviour and selected milestone.
  const tabs=page.getByRole('tablist',{name:'TSAAT introduction'});
  await tabs.getByRole('tab').first().focus();await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('#ov-origins').isVisible(),true);
  await page.locator('[data-ov-timeline="3"]').click();
  await tabs.getByRole('tab').first().click();await tabs.getByRole('tab').last().click();
  assert.equal(await page.locator('[data-ov-timeline="3"]').getAttribute('aria-pressed'),'true');
  await tabs.getByRole('tab').last().focus();await page.keyboard.press('Home');
  assert.equal(await tabs.getByRole('tab').first().getAttribute('aria-selected'),'true');

  // Every chapter participates in the same rail and previous/next sequence.
  for(const id of chapters){await jump(id);await assertAligned(id);}
  await jump('investigate');
  for(const id of ['process',...processSteps,'benefits']){await page.locator('[data-ov-next]').click();await assertAligned(id);}
  for(const id of [...processSteps].reverse().concat('process','investigate')){await page.locator('[data-ov-prev]').click();await assertAligned(id);}
  await assertFrames(1440,true);

  // Retained terrain controls still change the full original topology.
  await jump('terrain');await page.locator('[data-ov-layer="4"]').click();
  assert.equal(await page.locator('[data-ov-layer="4"]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('.ov-terrain-visual').getAttribute('data-layer'),'4');
  await page.locator('[data-ov-layer="0"]').click();

  // The investigation explains four different conditions, evidence and owners.
  await jump('investigate');
  const investigation=page.locator('[data-c1-story="noncompliance"]');
  assert.deepEqual(await investigation.locator('[data-c1-option]>span').allTextContents(),['Cyber Security Compliance','ICT System Compliance','Software Compliance','Coverage Compliance']);
  const conditions=[[/server/i,/vulnerabilit/i],[/\bATO\b/,/\bDIIS\b/],[/operating system|\bOS\b/i,/N[-\u2212\u2013]2/,/unsupported|no longer supported/i],[/discovery tool/i,/deploy/i,/configur/i]];
  const investigationArt=new Set(),investigationCaptions=new Set();
  for(let option=0;option<4;option++){
   const button=investigation.locator(`[data-c1-option="${option}"]`);await button.focus();await page.keyboard.press('Enter');
   assert.equal(await button.getAttribute('aria-pressed'),'true');
   assert.equal(await investigation.locator('[data-c1-option][aria-pressed="true"]').count(),1);
   let narrative=await page.locator('#c1-noncompliance-detail').innerText();
   const momentText=[];
   for(let step=0;step<3;step++){
    const moment=investigation.locator(`[data-c1-step="${step}"]`);await moment.focus();await page.keyboard.press('Space');
    assert.equal(await investigation.getAttribute('data-step'),String(step));
    momentText.push(await page.locator('#c1-noncompliance-caption').innerText());
    narrative+=' '+await page.locator('#c1-noncompliance-graphic').textContent();
   }
   assert.equal(new Set(momentText).size,3,'Investigation moments must explain distinct actions for option '+option);
   narrative+=' '+momentText.join(' ');
   for(const evidence of conditions[option])assert.match(narrative,evidence,'Missing investigation evidence for option '+option);
   if(option===3)assert.match(narrative,/discovery tool owner/i,'Coverage issues need the discovery tool owner');
   investigationArt.add(await page.locator('#c1-noncompliance-graphic').innerHTML());
   investigationCaptions.add(momentText.join(' '));
   assert.doesNotMatch(await page.locator('#c1-noncompliance-graphic').innerHTML(),/mission service|business service/i);
  }
  assert.equal(investigationArt.size,4,'The four compliance selections need distinct graphics');
  assert.equal(investigationCaptions.size,4,'The four compliance selections need scenario-specific captions');
  await investigation.locator('[data-c1-option="0"]').click();

  // The parent process story explains the five stages before their detailed subsections.
  await jump('process');
  const processStory=page.locator('[data-c1-story="process"]'),processArt=page.locator('#c1-process-graphic');
  assert.equal(await processStory.locator('[data-c1-option]').count(),0,'The overview process should be a single five-stage story');
  assert.equal(await processStory.locator('[data-c1-step]').count(),5);
  assert.equal(await processStory.getAttribute('data-playback'),'motion-paused');
  assert.equal(await processStory.locator('[data-c1-play]').isDisabled(),true);
  assert.equal(await processStory.locator('[data-c1-replay]').isDisabled(),true);
  const processGraphics=new Set(),processCaptions=new Set();
  for(let step=0;step<processSteps.length;step++){
   const control=processStory.locator(`[data-c1-step="${step}"]`);
   assert.match(await control.innerText(),new RegExp(processSteps[step],'i'));
   await control.focus();await page.keyboard.press(step%2?'Space':'Enter');
   assert.equal(await processStory.getAttribute('data-step'),String(step));
   assert.equal(await control.getAttribute('aria-pressed'),'true');
   assert.equal(await processStory.locator('[data-c1-step][aria-pressed="true"]').count(),1);
   assert.equal(await processArt.locator('svg').getAttribute('data-c1-art-frame'),String(step));
   assert.deepEqual(await processArt.locator('[data-c1-process-stage]').evaluateAll(nodes=>nodes.map(node=>node.dataset.stageStatus)),processSteps.map((_,index)=>index<step?'complete':index===step?'current':'upcoming'),'The process graphic does not show completed, current and upcoming stages');
   assert.match(await page.locator('#c1-process-caption').innerText(),new RegExp(processSteps[step],'i'));
   processGraphics.add(await processArt.innerHTML());processCaptions.add(await page.locator('#c1-process-caption').innerText());
  }
  assert.equal(processGraphics.size,5,'The process graphic needs five distinct stages');
  assert.equal(processCaptions.size,5,'The process captions need five distinct explanations');
  assert.equal(Number(await processStory.getAttribute('data-elapsed')),15000,'The process animation should span five three-second stages');

  // New chapters expose distinct captions and graphics through keyboard controls.
  for(const id of stories.filter(id=>id!=='process')){
   await jump(id==='noncompliance'?'investigate':id);
   const host=page.locator(`[data-c1-story="${id}"]`),graphic=page.locator(`#c1-${id}-graphic`),caption=page.locator(`#c1-${id}-caption`);
   assert.equal(await host.locator('[data-c1-option]').count(),['noncompliance','compliance'].includes(id)?4:3,'Unexpected number of chapter scenarios');
   assert.equal(await host.getAttribute('data-playback'),'motion-paused');
   assert.equal(await host.locator('[data-c1-play]').isDisabled(),true);
   const first=host.locator('[data-c1-step="0"]');await first.focus();await page.keyboard.press('Enter');
   const firstArt=await graphic.innerHTML(),firstText=await caption.innerText();
   const last=host.locator('[data-c1-step="2"]');await last.focus();await page.keyboard.press('Space');
   assert.equal(await host.getAttribute('data-step'),'2');
   assert.notEqual(await graphic.innerHTML(),firstArt,id+' graphic does not tell a changing story');
   assert.notEqual(await caption.innerText(),firstText,id+' caption did not follow the selected moment');
   const detail=page.locator(`#c1-${id}-detail`),before=await detail.innerText(),beforeArt=await graphic.innerHTML();
   await host.locator('[data-c1-option="2"]').click();
   assert.equal(await host.locator('[data-c1-option="2"]').getAttribute('aria-pressed'),'true');
   assert.notEqual(await detail.innerText(),before,id+' scenario has no distinct explanation');
   assert.notEqual(await graphic.innerHTML(),beforeArt,id+' scenario has no distinct graphic');
   assert.ok((await graphic.locator('svg').getAttribute('aria-label')).length>10,'Graphic needs an accessible explanation');
   await host.locator('[data-c1-option="0"]').click();
  }
  // Compliance uses the model's environments, with a separate denominator for each.
  await jump('compliance');
  const compliance=page.locator('[data-c1-story="compliance"]'),complianceGraphic=page.locator('#c1-compliance-graphic');
  const svgLines=async locator=>locator.evaluate(node=>[...node.querySelectorAll('text')].map(text=>text.textContent.replace(/\s+/g,' ').trim()));
  const displayedServerIds=lines=>[...new Set(lines.join(' ').match(/\b(?:D\d+|B-TST-01)\b/g)||[])].sort();
  const modelIds=['B-TST-01','D11','D3'];
  assert.deepEqual(displayedServerIds(await svgLines(page.locator('#c1-modelling-graphic'))),modelIds,'The upstream model has different server identities');
  assert.deepEqual(await compliance.locator('[data-c1-option]>span').allTextContents(),['Vulnerability status','OS version','OS support','Discovery Coverage']);
  const expectedMeasures=[
   {production:{compliant:1,noncompliant:1,total:2,percent:50,failedPercent:50},test:{compliant:1,noncompliant:0,total:1,percent:100,failedPercent:0}},
   {production:{compliant:0,noncompliant:2,total:2,percent:0,failedPercent:100},test:{compliant:1,noncompliant:0,total:1,percent:100,failedPercent:0}},
   {production:{compliant:1,noncompliant:1,total:2,percent:50,failedPercent:50},test:{compliant:0,noncompliant:1,total:1,percent:0,failedPercent:100}},
   {production:{compliant:1,noncompliant:1,total:2,percent:50,failedPercent:50},test:{compliant:0,noncompliant:1,total:1,percent:0,failedPercent:100}}
  ];
  for(let measure=0;measure<expectedMeasures.length;measure++){
   const control=compliance.locator(`[data-c1-option="${measure}"]`);await control.focus();await page.keyboard.press('Enter');
   await compliance.locator('[data-c1-step="0"]').click();
   const source=await svgLines(complianceGraphic.locator('[data-c1-compliance-evidence]'));
   assert.match(source.join(' '),/Cyber Hub/,'Evidence source is not shown');
   assert.match(source.join(' '),/Day 1\s*\/\s*06:00/,'The example evidence timestamp is not shown');
   assert.deepEqual(displayedServerIds(source),modelIds,'Evidence records do not use the modelled server IDs');
   await compliance.locator('[data-c1-step="1"]').click();
   assert.match((await svgLines(complianceGraphic)).join(' '),/ICT System B/,'Evidence is not placed in its ICT system model');
   for(const [environment,ids] of Object.entries({production:['D11','D3'],test:['B-TST-01']})){
    const environmentLines=await svgLines(complianceGraphic.locator(`[data-c1-model-environment="${environment}"]`));
    assert.deepEqual(displayedServerIds(environmentLines),ids,'Servers are assigned to the wrong model environment');
    assert.match(environmentLines.join(' '),new RegExp('total\\s+'+ids.length+'\\b','i'),'The model environment denominator is wrong');
   }
   await compliance.locator('[data-c1-step="2"]').click();
   assert.deepEqual(await svgLines(complianceGraphic.locator('[data-c1-compliance-evidence]')),source,'Source observations or their timestamp changed while calculating scores');
   const graphicLines=await svgLines(complianceGraphic);
   assert.deepEqual(displayedServerIds(graphicLines),modelIds,'The score graphic introduces unrelated server identities');
   assert.doesNotMatch(graphicLines.join(' '),/\bP(?:[1-9]|10)\b/,'The previous pooled server example remains');
   assert.equal(await complianceGraphic.locator('[data-c1-score-environment]').count(),2,'Production and Test need their own results');
   for(const [environment,expected] of Object.entries(expectedMeasures[measure])){
    const group=complianceGraphic.locator(`[data-c1-score-environment="${environment}"]`),lines=await svgLines(group);
    assert.match(await group.getAttribute('aria-label'),new RegExp(environment+' compliance result','i'));
    const compliantLine=lines.find(text=>/\bcompliant\b/i.test(text)&&!/non[\s-]*compliant/i.test(text)&&/\d\s*\/\s*\d/.test(text));
    const noncompliantLine=lines.find(text=>/non[\s-]*compliant/i.test(text)&&/\d\s*\/\s*\d/.test(text));
    assert.ok(compliantLine,'Missing labelled compliant count for '+environment+' measure '+measure);
    assert.ok(noncompliantLine,'Missing labelled non-compliant count for '+environment+' measure '+measure);
    assert.match(compliantLine,new RegExp('\\b'+expected.compliant+'\\s*\\/\\s*'+expected.total+'\\b'),'Incorrect compliant count or environment denominator');
    assert.match(compliantLine,new RegExp('(?:^|\\D)'+expected.percent+'%(?:\\D|$)'),'Incorrect compliant percentage');
    assert.match(noncompliantLine,new RegExp('\\b'+expected.noncompliant+'\\s*\\/\\s*'+expected.total+'\\b'),'Incorrect non-compliant count or environment denominator');
    assert.match(noncompliantLine,new RegExp('(?:^|\\D)'+expected.failedPercent+'%(?:\\D|$)'),'Incorrect non-compliant percentage');
   }
  }
  await compliance.locator('[data-c1-option="0"]').click();
  await assertUniqueIds();

  // Expanded diagrams preserve the selected frame and return keyboard focus.
  for(const id of ['process','discovery']){
   await jump(id);const expand=page.locator(`[data-ov-expand="${id}"]`),selectedGraphic=await page.locator(`#c1-${id}-graphic svg`).textContent();await expand.click();
   assert.equal(await page.locator('#overview-diagram-dialog').evaluate(n=>n.open),true);
   assert.equal(await page.locator('#ov-diagram-canvas svg').count(),1);
   assert.equal(await page.locator('#ov-diagram-canvas svg').textContent(),selectedGraphic,'Expanded diagram changed the selected story stage');
   if(id==='process')assert.equal(await page.locator('#ov-diagram-canvas svg').getAttribute('data-c1-art-frame'),'4','Expanded process did not preserve the selected final stage');
   await page.locator('[data-ov-zoom="in"]').click();await page.locator('[data-ov-zoom="fit"]').click();
   await page.keyboard.press('Escape');
   assert.equal(await expand.evaluate(n=>n===document.activeElement),true,'Closing expanded graphic lost focus');
  }

  // The five-stage process also advances automatically and can pause or replay.
  await page.emulateMedia({reducedMotion:'no-preference'});await jump('process');await processStory.locator('[data-c1-replay]').click();
  await page.waitForFunction(()=>document.querySelector('[data-c1-story="process"]').dataset.playback==='playing');
  const processStart=await processArt.innerHTML();
  await page.waitForFunction(()=>Number(document.querySelector('[data-c1-story="process"]').dataset.step)>=1);
  assert.notEqual(await processArt.innerHTML(),processStart,'Automatic process playback did not change the graphic');
  await processStory.locator('[data-c1-play]').click();const processPaused=await processStory.getAttribute('data-elapsed');
  await page.waitForTimeout(150);assert.equal(await processStory.getAttribute('data-elapsed'),processPaused,'Process pause did not hold the animation');
  await processStory.locator('[data-c1-replay]').click();
  assert.equal(await processStory.getAttribute('data-step'),'0','Process replay did not return to Discovery');
  await page.locator('[data-ov-expand="process"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-c1-story="process"]').dataset.playback!=='playing');
  const processBlocked=await processStory.getAttribute('data-elapsed');await page.waitForTimeout(150);
  assert.equal(await processStory.getAttribute('data-elapsed'),processBlocked,'Process animation continued behind its expanded diagram');
  await page.keyboard.press('Escape');

  // Playback runs only in view, pauses behind dialogs and obeys the global toggle.
  await page.emulateMedia({reducedMotion:'no-preference'});await jump('discovery');
  const playing=page.locator('[data-c1-story="discovery"]');await playing.locator('[data-c1-replay]').click();
  await page.waitForFunction(()=>document.querySelector('[data-c1-story="discovery"]').dataset.playback==='playing');
  await page.waitForFunction(()=>Number(document.querySelector('[data-c1-story="discovery"]').dataset.elapsed)>120);
  await playing.locator('[data-c1-play]').click();const paused=await playing.getAttribute('data-elapsed');
  await page.waitForTimeout(180);assert.equal(await playing.getAttribute('data-elapsed'),paused,'Pause did not stop the sequence');
  await playing.locator('[data-c1-play]').click();
  await page.locator('[data-action="search"]').click();await page.locator('#query').waitFor();
  await page.waitForFunction(()=>document.querySelector('[data-c1-story="discovery"]').dataset.playback!=='playing');
  const blocked=await playing.getAttribute('data-elapsed');await page.waitForTimeout(150);assert.equal(await playing.getAttribute('data-elapsed'),blocked,'Animation progressed behind a modal');
  await page.keyboard.press('Escape');await jump('benefits');
  await page.waitForFunction(()=>document.querySelector('[data-c1-story="discovery"]').dataset.playback!=='playing');
  const offscreen=await playing.getAttribute('data-elapsed');await page.waitForTimeout(150);assert.equal(await playing.getAttribute('data-elapsed'),offscreen,'Offscreen animation continued');
  await jump('discovery');await playing.locator('[data-c1-replay]').click();await page.locator('[data-ov-motion]').click();
  assert.equal(await page.locator('.concept-page').getAttribute('data-motion'),'paused');
  assert.notEqual(await playing.getAttribute('data-playback'),'playing');
  await page.locator('[data-ov-motion]').click();await page.emulateMedia({reducedMotion:'reduce'});

  // All desktop chapters fit the shared frame; narrow frames remain scrollable.
  await page.setViewportSize({width:1440,height:1100});await assertFrames(1440,true);
  for(const id of chapters){await jump(id);const frame=page.locator(id==='what'||id==='origins'?'.ov-introduction':`[data-ov-frame="${id}"]`);await frame.screenshot({path:path.join(output,`concept-chapter-${id}-1440.png`)});}
  for(const width of [768,390,320]){
   await page.setViewportSize({width,height:1100});await assertFrames(width);
   await assertHeroTextBounds(width);
   for(const id of ['what','origins','process','discovery','compliance','remediation']){await jump(id);await assertAligned(id);}
   const frame=page.locator('#ov-discovery');await frame.focus();await page.keyboard.press('End');
   await page.waitForFunction(()=>{const n=document.querySelector('#ov-discovery');return n.scrollTop>=n.scrollHeight-n.clientHeight-2;});
   assert.equal(await frame.evaluate(n=>getComputedStyle(n).overflowY),'auto','Narrow frame cannot scroll');
   await jump('discovery');const resetScrollTop=await frame.evaluate(n=>n.scrollTop);assert.ok(resetScrollTop<=1,'Reopening a chapter did not reset its inner scroll at '+width+' (scrollTop='+resetScrollTop+')');
   if(width===390){for(const id of ['what','process','discovery','compliance']){await jump(id);await page.screenshot({path:path.join(output,`concept-chapter-${id}-${width}.png`)});}}
  }
  await page.emulateMedia({media:'print'});
  assert.equal(await page.locator('#ov-what').isVisible(),true);assert.equal(await page.locator('#ov-origins').isVisible(),true);
  assert.ok(await page.locator('[data-ov-frame]').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).overflowY==='visible')),'Printed chapters are clipped');
  await page.emulateMedia({media:'screen'});await page.setViewportSize({width:1440,height:1100});

  // Offline saved copies retain the new sequence and the comparison overview.
  await page.locator('[data-action="workbook"]').click();const event=page.waitForEvent('download');await page.locator('[data-action="save"]').click();
  const saved=path.join(fs.mkdtempSync(path.join(output,'concept-copy-')),'TSAAT-User-Guide.html');await(await event).saveAs(saved);
  await page.goto(pathToFileURL(saved).href+'#overview-concept-1');await conceptReady();await assertNavigation();
  await jump('evidence');assert.ok(await page.locator('[data-c1-story="evidence"]').isVisible());
  const old=await page.locator('[data-c1-story="evidence"]').elementHandle();
  await page.locator('#sidebar a[href="#overview"]').click();await originalReady();
  assert.equal(await page.locator('#ov-what .ov-hero-visual').innerHTML(),originalHero,'The original Overview hero changed');
  assert.equal(await page.locator('#ov-shadow,#ov-services,#ov-reporting,#ov-vulnerabilities').count(),4,'Comparison overview lost its original chapters');
  assert.equal(await old.evaluate(n=>n.isConnected),false,'Previous concept remained attached after leaving');
  await page.locator('#sidebar a[href="#overview-concept-1"]').click();await conceptReady();await assertUniqueIds();
  assert.deepEqual(errors,[],'Browser errors');assert.deepEqual(requests,[],'The offline guide attempted HTTP requests');
  console.log('PASS: Concept 1 chapter narrative; unchanged origins and cyber terrain; four non-compliance scenarios; TSAAT Process hierarchy, five-stage animation and nested chapters; separate environment compliance scores; keyboard controls, playback lifecycle, reduced motion, diagram expansion, responsive 870px frames, print, offline search and saved copies.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
