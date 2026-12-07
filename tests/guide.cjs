const fs=require('fs'),path=require('path'),os=require('os'),assert=require('node:assert/strict');
const {pathToFileURL}=require('url');
const http=require('node:http');
const {chromium}=require('playwright');
const JSZip=require('jszip');
const out=path.resolve(__dirname,'../guide'),url=pathToFileURL(path.join(out,'TSAAT-User-Guide.html')).href;
const structure=require('../src/structure.json');
const checkGuideLayout=require('./guide-layout.cjs');
const roles=Object.keys(structure.roles),topics=Object.entries(structure.topics),fail=[];
const results=path.join(__dirname,'../build/test-results');
fs.mkdirSync(results,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome',headless:true,ignoreDefaultArgs:['--hide-scrollbars'],args:['--disable-extensions','--disable-background-networking','--no-first-run','--disable-default-apps','--no-proxy-server']});
 let fixtureServer;
 try{
 const ctx=await browser.newContext({viewport:{width:1440,height:940},acceptDownloads:true}),p=await ctx.newPage();
 p.on('pageerror',e=>{fail.push(e.message);console.log('PAGE ERROR',e.message);});
 await p.goto(url+'#feature-guide');await p.getByRole('heading',{name:'TSAAT User Guide'}).waitFor({timeout:7000});
 assert.equal(await p.locator('.topbar .search-trigger,.topbar [data-action="search"]').count(),0);
 await p.screenshot({path:path.join(results,'desktop.png')});
 const removedNames=['Choose your role','Common tasks','Set your scope','Explore workspace','Scope','Insights','Evidence','Workspace map'];
 for(const route of ['#map', '#feature-guide']){
   await p.goto(url+route);
   await p.getByRole('heading',{name:'TSAAT User Guide',exact:true,level:1}).waitFor();
   assert.equal(await p.locator('#sidebar nav a').count(),6);
   assert.equal(await p.locator('#sidebar a[aria-current="page"]').innerText(),'TSAAT User Guide');
   assert.equal(await p.locator('.role-card,.hero button:not(#generate-guide-pdf),.hero a:not(.glossary-link),.role-nav,[data-layer]').count(),0);
   assert.equal(await p.locator('.hero #generate-guide-pdf').count(),1);
   const sections=await p.locator('.map-block').evaluateAll(cards=>cards.map(card=>({
     group:card.classList[1],accent:getComputedStyle(card).getPropertyValue('--accent').trim()
   })));
   assert.deepEqual(sections.map(section=>section.group),['shared','dis','cyber','find','meas','gov']);
   assert.equal(new Set(sections.map(section=>section.accent)).size,6);
   const regions={shared:'route',dis:'layer-middle',cyber:'layer-top',find:'summit',meas:'grid',gov:'layer-bottom'};
   await p.emulateMedia({reducedMotion:'reduce'});
   for(const [group,region] of Object.entries(regions)){
     await p.locator('.map-block.'+group+' header').hover();
     const active=await p.locator('.terrain-art > g').evaluateAll(nodes=>nodes.filter(node=>getComputedStyle(node).filter!=='none').map(node=>node.getAttribute('class')));
     assert.deepEqual(active,['terrain-'+region]);
   }
   for(const label of removedNames)assert.equal(await p.getByText(label,{exact:true}).count(),0,'Unexpected label '+label);
   for(const [group,ids] of Object.entries(structure.groups)){
     const actual=await p.locator('.map-block.'+group+' .mini-topic').evaluateAll(links=>links.map(a=>a.hash));
     assert.deepEqual(actual,ids.map(id=>'#topic/'+id));
   }
 }
 await p.locator('.map-block.shared a[href="#topic/scope"]').click();
 await p.getByRole('heading',{name:'Choose what to include',exact:true,level:1}).waitFor();
 await p.locator('.breadcrumb').getByRole('link',{name:'TSAAT User Guide'}).click();
 await p.getByRole('heading',{name:'TSAAT User Guide',exact:true}).waitFor();
 await p.locator('#sidebar a[href="#roles"]').click();
 await p.getByRole('heading',{name:'Guides by role',exact:true,level:1}).waitFor();
 assert.equal(await p.locator('.role-card').count(),4);
 for(const id of roles){await p.goto(url+'#role/'+id);await p.waitForSelector('.steps li');assert.equal(await p.locator('.steps li').count(),4);}
 for(const [id,t] of topics){await p.goto(url+'#topic/'+id);await p.waitForSelector('.topic-banner h1');assert.equal(await p.locator('.steps li').count(),t.n);assert.equal(await p.locator('a a').count(),0,'Nested link on '+id);}
 await p.goto(url+'#topic/topology');await p.locator('[data-example="1"]').click();await p.waitForSelector('.root-node');assert.match(await p.locator('.teaching-graph').textContent(),/Endpoint B/);await p.screenshot({path:path.join(results,'topology-page.png')});
 await p.goto(url+'#topic/govern-end');await p.locator('[data-example="2"]').click();assert.match(await p.locator('#example-note').textContent(),/four required checks gives 75%/);
 // Keyboard glossary navigation opens the intended definition and continues from its summary.
 const coverage=p.locator('a[data-glossary-term="coverage"]');await coverage.focus();await p.keyboard.press('Enter');
 await p.waitForURL(/#reference\/gloss\/coverage$/);
 assert.equal(await p.locator('#ref-coverage').getAttribute('open'),'');
 assert.equal(await p.locator('#ref-coverage > summary').innerText(),'Discovery coverage');
 assert.equal(await p.locator('#ref-coverage > summary').evaluate(el=>el===document.activeElement),true);
 assert.equal(await p.locator('a a').count(),0);
 await p.goto(url+'#map');await p.waitForSelector('.map-block');assert.equal(await p.locator('.map-block .mini-topic').count(),topics.length);
 const remediation=p.locator('.map-block.cyber a[href="#topic/remediation-priorities"]');
 await remediation.click();await p.getByRole('heading',{level:1,name:'Remediation Priorities',exact:true}).waitFor();
 await p.getByRole('button',{name:/31 P1 open 181\+ days/}).click();
 assert.match(await p.locator('#example-note').innerText(),/31 long-open findings/);
 await p.goto(url+'#practice/arp');await p.locator('#lab-launch').waitFor();assert.equal(await p.locator('[data-answer],.scenario,.scenario-link').count(),0);assert.match(await p.locator('.launch-copy').textContent(),/do not need to install anything, run a server or connect to the internet/);
 await p.goto(url+'#reference/fix/nopath');assert.equal(await p.locator('#ref-nopath').getAttribute('open'),'');
 await p.keyboard.press('/');await p.locator('#query').fill('reserved');assert.ok(await p.locator('.search-result[href="#topic/explore-vuln"]').count()>0);
 await p.locator('#query').fill('zznothingxyz');assert.match(await p.locator('.nothing').textContent(),/No matching/);
 await p.locator('#query').fill('Shadow IT Explorer');await p.keyboard.press('Enter');assert.match(p.url(),/#topic\/shadow/);
 assert.equal(await p.locator('.topbar [data-action="workbook"]').count(),0);
 const book=fs.readFileSync(path.join(out,'TSAAT-Guide-Text.xlsx'));
 // Use an inline string to verify that separately hosted workbook wording is loaded.
 const zip=await JSZip.loadAsync(book),file='xl/worksheets/sheet2.xml';
 let xml=await zip.file(file).async('string');
 const target=/<x:c\b[^>]*\bt="str"[^>]*><x:v>TSAAT User Guide<\/x:v><\/x:c>/;
 assert.ok(target.test(xml));
 const edited='Evidence &amp; assurance field guide';
 xml=xml.replace(/(<x:c r="C[0-9]+"[^>]*\bt=")str("[^>]*>)<x:v>TSAAT User Guide<\/x:v>(<\/x:c>)/g,'$1inlineStr$2<x:is><x:t>'+edited+'</x:t></x:is>$3');
 zip.file(file,xml);let fresh=await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'});
 const mobile=await ctx.newPage({});await mobile.setViewportSize({width:390,height:844});await mobile.goto(url+'#feature-guide');await mobile.locator('.hero').waitFor();await mobile.screenshot({path:path.join(results,'mobile.png'),fullPage:true});
 assert.equal(await mobile.locator('.topbar .search-trigger,.topbar [data-action="search"]').count(),0);
 for(const route of ['overview','roles','map','role/system','topic/topology','topic/govern-soft','practice','reference']){await mobile.goto(url+'#'+route);await mobile.waitForTimeout(25);assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile overflow '+route);}
 await mobile.locator('.hamb').click();await mobile.locator('#sidebar a[href="#roles"]').click();await mobile.locator('.role-card[href="#role/manager"]').click();assert.equal(await mobile.locator('body').getAttribute('class')||'','');
 // Stream the complete media-rich guide over loopback without passing a large
 // base64 response through the browser automation transport.
 const web=await ctx.newPage();let mode='valid';
 fixtureServer=http.createServer((request,response)=>{
   if(request.url.endsWith('.xlsx')){response.writeHead(mode==='missing'?404:200,{'Content-Type':'application/octet-stream'});response.end(mode==='valid'?fresh:Buffer.from('bad'));return;}
   if(request.url.split('?')[0]!=='/index.html'){response.writeHead(404);response.end();return;}
   response.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});fs.createReadStream(path.join(out,'TSAAT-User-Guide.html')).pipe(response);
 });
 await new Promise((resolve,reject)=>{fixtureServer.once('error',reject);fixtureServer.listen(0,'127.0.0.1',resolve);});
 const fixtureUrl=`http://127.0.0.1:${fixtureServer.address().port}/index.html`;
 for(const test of ['valid','missing','bad']){
  mode=test;
  const workbookResponse=web.waitForResponse(response=>response.url().endsWith('.xlsx'));
  await web.goto(fixtureUrl+'?case='+test+'#feature-guide');
  await workbookResponse;
  const heading=test==='valid'?'Evidence & assurance field guide':'TSAAT User Guide';
  await web.getByRole('heading',{name:heading,exact:true}).waitFor();
 }
 await checkGuideLayout(p);
 assert.deepEqual(fail,[]);console.log('PASS: browser rendered desktop/mobile; User Guide workspace widths and breadcrumbs; four role pathways; all feature walkthroughs and workspace groups; diagrams, glossary, practice launcher without scenarios, search, HTTP workbook selection/fallback.');
 }finally{await browser.close();if(fixtureServer)await new Promise(resolve=>fixtureServer.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});

