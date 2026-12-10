'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright'),JSZip=require('../vendor/jszip/jszip.min.js');
const {checkSpiBreakdowns}=require('./practice-spi-breakdowns.cjs');
const {checkTopologyBranches}=require('./practice-topology-branches.cjs');
const {checkTopologyPaths}=require('./practice-topology-paths.cjs');
const {checkPersonaWorkspaces}=require('./practice-personas.cjs');
const {checkFindingDevice}=require('./practice-finding-device.cjs');
const {checkDeviceMenu,openDeviceCmdb}=require('./practice-device-menu.cjs');
const root=path.resolve(__dirname,'..'),results=path.join(root,'build/test-results');
const guideUrl=pathToFileURL(path.join(root,'guide/TSAAT-User-Guide.html')).href;
fs.mkdirSync(results,{recursive:true});
(async()=>{
 const bundle=fs.readFileSync(path.join(root,'guide/TSAAT-Practice-Lab.html'),'utf8');
 const zip=await JSZip.loadAsync(bundle.match(/id="practice-data"[^>]*>([^<]+)/)[1],{base64:true});
 const manifest=JSON.parse(await zip.file('store.json').async('string'));
 const provenance=JSON.parse(fs.readFileSync(path.join(root,'practice-lab/source-manifest.json'),'utf8'));
 assert.deepEqual(manifest.snapshots.map(({id,date})=>({id,date})),provenance.snapshots);
 assert.ok(manifest.snapshots.length>=13,'The redeveloped lab includes the complete sample history');
 for(const snapshot of manifest.snapshots)assert.ok(zip.file(snapshot.observedEvidenceFile||'analytics/'+snapshot.id+'.json'),'Missing observed evidence for '+snapshot.date);
 const samples=await Promise.all(manifest.snapshots.map(async item=>JSON.parse(await zip.file(item.file).async('string'))));
 const latest=samples.at(-1),initial='/discovery-coverage?discoveryView=endpoints&network=net-1&dataDate='+latest.snapshotDate;
 const expected=(sample,net='net-1')=>sample.assets.filter(a=>a.networkId===net).length;
 const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome',headless:true,args:['--disable-extensions','--disable-background-networking','--no-first-run']});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true,offline:true});
  const errors=[],requests=[];
  context.on('page',page=>{
   page.on('pageerror',error=>{errors.push(error.message);console.error('PAGE ERROR',error.message)});
   page.on('console',message=>{if(message.type()==='error'){errors.push(message.text());console.error('CONSOLE',message.text())}});
   page.on('request',request=>{if(/^https?:/.test(request.url()))requests.push(request.url());});
  });
  const guide=await context.newPage();await guide.goto(guideUrl+'#practice');await guide.locator('#lab-launch').waitFor();
  assert.equal(await guide.locator('.scenario,[data-answer]').count(),0);
  for(const label of ['Practice scenarios','Practice questions'])assert.equal(await guide.getByText(label,{exact:true}).count(),0);
  const launch=guide.locator('#lab-launch button[type="submit"]');
  assert.equal(await guide.locator('input[type="email"],#learner-name,#lab-launch input').count(),0);
  assert.equal(await launch.isEnabled(),true);
  await guide.screenshot({path:path.join(results,'practice-launch.png')});
  const popup=context.waitForEvent('page');await guide.locator('#lab-launch button').click();const app=await popup;
  async function home(page){
   await page.locator('#workspace [data-route-ready-key="%2F%3F"]').waitFor({state:'attached'});
   await page.locator('select[aria-label="Active persona"]:enabled').waitFor();
   assert.equal(await page.locator('#workspace h1,.practice-banner').count(),0);
   assert.equal(await page.getByLabel('Active persona').inputValue(),'');
  }
  async function visitBookmark(page,route){
   await page.evaluate(target=>{
    history.pushState(history.state,'','#'+target);
    dispatchEvent(new HashChangeEvent('hashchange'));
   },route);
  }
  async function openBaseline(){
   await visitBookmark(app,initial);
   await app.waitForFunction(({date,total})=>
    document.querySelector('.endpoint-total small')?.textContent.includes(date)&&
    Number(document.querySelector('.endpoint-total strong')?.textContent.replaceAll(',',''))===total,
    {date:latest.snapshotDate,total:expected(latest)});
   await ready();
  }
  async function ready(title='End Point Explorer'){
   const insights={'Installed Software Insights':'#software-briefing-title','End Point Insights':'#endpoint-insights-title','Security Vulnerability Insights':'#vulnerability-insights-title'};
   await (insights[title]?app.locator(insights[title]):app.getByRole('heading',{name:title,exact:true,level:1})).waitFor({timeout:20000});
   await app.locator('#workspace [aria-busy="true"]').waitFor({state:'hidden',timeout:20000});
   await app.locator('dialog.loading-modal').waitFor({state:'hidden',timeout:20000});
   await (insights[title]?app.locator(insights[title]):app.getByRole('heading',{name:title,exact:true,level:1})).waitFor();
  }
  async function download(button,suffix){
   const promised=app.waitForEvent('download',{timeout:30000});await button.click();let item;
   try{item=await promised}catch(error){console.error('DOWNLOAD STATE',await app.locator('body').innerText());await app.screenshot({path:path.join(results,'download-failure.png')});throw error}
   assert.ok(item.suggestedFilename().endsWith(suffix));const bytes=fs.readFileSync(await item.path());
   assert.ok(bytes.length>1000);assert.equal(bytes.subarray(0,suffix==='.pdf'?5:2).toString(),suffix==='.pdf'?'%PDF-':'PK');
   await item.saveAs(path.join(results,item.suggestedFilename()));return bytes;
  }
  await home(app);
  const sidebar=app.getByRole('complementary',{name:'Workspace navigation'});
  const labFooter=sidebar.locator('[data-practice-lab-footer]');
  const resetButton=labFooter.getByRole('button',{name:'Reset lab',exact:true});
  async function checkResetPosition(){
   await resetButton.waitFor();
   const footerBox=await labFooter.boundingBox(),sidebarBox=await sidebar.boundingBox();
   const distanceFromBottom=sidebarBox.y+sidebarBox.height-footerBox.y-footerBox.height;
   assert.ok(distanceFromBottom>=-1 && distanceFromBottom<=24,'Practice lab section is at the bottom of the sidebar');
   const buttonBox=await resetButton.boundingBox();
   assert.ok(buttonBox.y>=0 && buttonBox.y+buttonBox.height<=app.viewportSize().height,'Reset lab is visible without scrolling');
  }
  await checkResetPosition();
  assert.match(await labFooter.innerText(),/practice lab/i);
  assert.ok(await labFooter.evaluate(footer=>{
   const lastLink=Array.from(document.querySelectorAll('#workspace-navigation .workspace-nav-link')).at(-1);
   return lastLink && Boolean(lastLink.compareDocumentPosition(footer)&Node.DOCUMENT_POSITION_FOLLOWING);
  }),'The practice lab section follows workspace navigation');
  const defaultDate=await app.getByLabel('Data date').inputValue();
  await app.getByLabel('Data date').fill(latest.snapshotDate);
  await app.locator('#workspace-navigation').getByRole('link',{name:'End Point Explorer',exact:true}).click();
  await app.getByRole('heading',{name:'Select a workspace scope'}).waitFor();
  await app.getByRole('button',{name:'Select managed networks',exact:true}).click();
  await app.getByRole('checkbox',{name:'Aegis Mesh North',exact:true}).check();
  await app.getByRole('button',{name:'Update Managed Network filter'}).click();await ready();
  const firstToken=await app.evaluate(()=>window.name);assert.match(firstToken,/^tsaat-practice:[a-f0-9]{32}$/);
  function assertPrivateLaunchUrl(page){assert.doesNotMatch(decodeURIComponent(page.url()),/[?&#](?:learner|email|name)=/i);}
  assertPrivateLaunchUrl(app);
  const liveBlobUrl=app.url();assert.match(liveBlobUrl,/^blob:/);
  assert.equal(await app.evaluate(()=>window.opener),null);
  assert.equal(Number((await app.locator('.endpoint-total strong').innerText()).replaceAll(',','')),expected(latest));
  assert.equal(await app.locator('iframe').count(),0);
  const search=app.getByRole('searchbox',{name:'Search all endpoint fields'});
  await search.fill('10.77.0.105');
  const device=app.locator('.device-drill-trigger[data-asset-id="srv-0005"]');
  await openDeviceCmdb(app,device);
  await app.getByRole('button',{name:'Close CMDB Drill Through'}).waitFor();
  await app.locator('dialog[aria-busy="false"]').waitFor();
  assert.match(await app.getByRole('dialog').innerText(),/srv-0005/);
  const record=app.getByRole('dialog').getByRole('link',{disabled:true}).first();
  await record.hover();
  assert.equal(await record.getAttribute('href'),null);
  assert.equal(await record.evaluate(el=>getComputedStyle(el).cursor),'not-allowed');
  await app.keyboard.press('Escape');
  await app.getByRole('button',{name:'Close CMDB Drill Through'}).waitFor({state:'hidden'});
  await app.waitForFunction(el=>el===document.activeElement,await device.elementHandle());
  await checkDeviceMenu(app,context,device,['End Point Explorer']);
  const workbook=await JSZip.loadAsync(await download(app.getByRole('button',{name:'Export Excel',exact:true}),'.xlsx'));
  const sheet=await workbook.file('xl/worksheets/sheet1.xml').async('string');
  assert.match(sheet,/10\.77\.0\.105/);assert.doesNotMatch(sheet,/10\.77\.0\.107/);
  await openDeviceCmdb(app,device);
  await app.getByRole('button',{name:'Explore Impact Topology',exact:true}).click();await ready('Topology Explorer');
  assert.equal(await app.getByRole('dialog').count(),0);
  await app.locator('.topology-canvas').waitFor();assert.match(app.url(),/network=net-1/);
  await openBaseline();
  await search.fill('');await app.screenshot({path:path.join(results,'practice-session.png')});
  // The independent fixture counts must agree with the reused provider for every week.
  for(const sample of samples){
   await app.getByLabel('Data date').fill(sample.snapshotDate);
   await app.waitForFunction(date=>document.querySelector('.endpoint-total small')?.textContent.includes(date),sample.snapshotDate);
   assert.equal(Number((await app.locator('.endpoint-total strong').innerText()).replaceAll(',','')),expected(sample));
  }
  await app.getByRole('button',{name:/^Managed Network/}).click();
  const networkSelect=app.locator('.workspace-scope-popover').filter({has:app.getByRole('checkbox',{name:'Aegis Mesh North',exact:true})});
  await networkSelect.getByRole('checkbox',{name:'Aegis Mesh North',exact:true}).uncheck();
  const nextNetwork=latest.managedNetworks.find(n=>n.id!=='net-1'&&n.id!=='net-unassigned');
  await networkSelect.getByRole('checkbox',{name:nextNetwork.name,exact:true}).check();
  await app.getByRole('button',{name:'Update Managed Network filter'}).click();
  await app.waitForFunction(id=>location.hash.includes('network='+id),nextNetwork.id);await ready();
  assert.equal(Number((await app.locator('.endpoint-total strong').innerText()).replaceAll(',','')),expected(latest,nextNetwork.id));
  await openBaseline();
  await app.getByRole('button',{name:/^Security Domain:/}).click();
  const domains=app.getByRole('group',{name:'Security Domain options',exact:true});
  const boxes=domains.getByRole('checkbox');
  for(let i=0;i<await boxes.count();i++){const label=await boxes.nth(i).evaluate(el=>el.parentElement.textContent.trim());await boxes.nth(i).setChecked(label==='PROTECTED');}
  await app.getByRole('button',{name:'Update Security Domain filter'}).click();
  await app.waitForFunction(()=>location.hash.includes('securityDomain=PROTECTED'));
  await ready();assert.equal(Number((await app.locator('.endpoint-total strong').innerText()).replaceAll(',','')),latest.assets.filter(a=>a.networkId==='net-1'&&a.securityDomain==='PROTECTED').length);
  await openBaseline();
  await app.getByRole('button',{name:/^ICT System:/}).click();
  const system=latest.ictSystems.find(s=>latest.assets.some(a=>a.systemContext?.systemId===s.id&&a.networkId&&a.networkId!=='net-unassigned'));
  await app.getByRole('group',{name:'ICT System options',exact:true}).getByRole('checkbox',{name:system.name,exact:true}).check();
  await app.getByRole('button',{name:'Update ICT System filter'}).click();await app.waitForFunction(id=>location.hash.includes('system='+id),system.id);await ready();
  assert.ok(!app.url().includes('network='));assert.equal(Number((await app.locator('.endpoint-total strong').innerText()).replaceAll(',','')),latest.assets.filter(a=>a.systemContext?.systemId===system.id&&a.networkId&&a.networkId!=='net-unassigned').length);
  await openBaseline();
  for(const label of ['Mission Services','Business Service']){
   await app.getByRole('button',{name:new RegExp('^'+label+':')}).click();
   await app.getByRole('group',{name:label+' options'}).getByRole('checkbox').first().check();
   await app.getByRole('button',{name:'Update '+label+' filter'}).click();
   await app.waitForFunction(key=>location.hash.includes(key+'=')&&location.hash.includes('system='),label==='Mission Services'?'missionService':'businessService');
   await ready(); assert.ok(!app.url().includes('network='));
   await openBaseline();
  }
  await checkPersonaWorkspaces(app,visitBookmark,ready);
  for(const [label,view] of [['Installed Software Explorer','installed-software'],['Security Vulnerability Explorer','security-vulnerabilities'],['Shadow IT Explorer','shadow-it']]){
   await app.getByRole('link',{name:label,exact:true}).click();await ready(label);
   await download(app.getByRole('button',{name:'Export Excel',exact:true}),'.xlsx');
   assert.match(app.url(),new RegExp('discoveryView='+view));
   if(view==='installed-software'){
    const devices=app.locator('.device-drill-trigger');
    const ids=await devices.evaluateAll(items=>items.map(item=>item.dataset.assetId));
    const repeated=ids.findIndex((id,index)=>ids.indexOf(id)<index);
    assert.ok(repeated>=0,'A host with multiple installations is present');
    await checkDeviceMenu(app,context,devices.nth(repeated),['Discovery Compliance Explorer']);
   }
   if(view==='security-vulnerabilities') await checkDeviceMenu(app,context,app.locator('.device-drill-trigger').first(),['Security Vulnerability Explorer']);
   if(view==='shadow-it'){
    const results=app.getByRole('region',{name:'Shadow IT results'});
    const search=results.getByRole('searchbox');
    await search.fill('10.88.0.28');
    const observation=results.getByRole('row').filter({has:app.getByText('10.88.0.28',{exact:true})});
    const observer=observation.getByRole('button',{name:'Edge Device 22',exact:true});
    assert.equal(await observer.getAttribute('data-asset-id'),'netd-0022');
    await checkDeviceMenu(app,context,observer);
    assert.equal(await search.inputValue(),'10.88.0.28');
    await search.fill('');
    await app.getByRole('button',{name:/^Discovery approach: IP Scan,/}).click();
    const owners=results.locator('tbody .endpoint-name');
    assert.ok(await owners.count()>0);
    assert.deepEqual(await owners.locator('span[title="N/A"]').count(),await owners.count());
    assert.equal(await owners.locator('button,a').count(),0);
   }
  }
  await app.getByRole('link',{name:'Topology Explorer',exact:true}).click();await ready('Topology Explorer');
  await app.locator('[data-topology-result]').first().click();await app.locator('.topology-canvas').waitFor();
  await app.getByRole('tab',{name:'Dependencies',exact:true}).click();assert.match(app.url(),/topologyMode=dependencies/);assert.match(app.url(),/network=net-1/);
  await download(app.getByRole('button',{name:'Generate Impact Report',exact:true}),'.pdf');
  await app.screenshot({path:path.join(results,'practice-topology.png')});
  await visitBookmark(app,'/discovery-coverage?discoveryView=topology&network=net-1&topologyCi=network%3Anet-1&topologyMode=dependencies&dataDate='+latest.snapshotDate);
  await checkTopologyBranches(app,'network:net-1');
  await checkTopologyPaths(app,visitBookmark,latest.snapshotDate);
  const topologyScope='/discovery-coverage?discoveryView=topology&network=net-1&dataDate='+latest.snapshotDate;
  const lookup=app.locator('.topology-lookup'), matching=app.getByRole('complementary',{name:'CI lookup results'});
  const clearTopology=lookup.getByRole('button',{name:'Clear filters',exact:true});
  for(const grouped of [false,true]){
   const base=topologyScope+(grouped?'&topologyMode=dependencies':'');
   const params=new URLSearchParams(grouped?{
    topologyAll:'1',topology_name:'Server',topology_filters:JSON.stringify({name:['asset:srv-0005']})
   }:{topologyCi:'network:net-1'});
   await visitBookmark(app,base+'&'+params);
   await matching.locator(grouped?'[data-topology-show-all][aria-pressed="true"]':'[data-topology-result="network:net-1"][aria-pressed="true"]').waitFor();
   await app.locator('.topology-canvas').waitFor();
   if(grouped){
    await lookup.getByRole('button',{name:'Clear CI name or ID bookmark search'}).waitFor();
    await lookup.getByRole('button',{name:'Clear CI name or ID filter'}).waitFor();
    assert.equal(await matching.getByRole('status').innerText(),'1 results');
    await clearTopology.press('Enter');
   }else await clearTopology.click();
   await app.locator('.topology-welcome').waitFor();
   assert.equal(await app.locator('.topology-canvas,.topology-evidence,.topology-filter-chips').count(),0);
   assert.equal(await matching.locator('button[aria-pressed="true"]').count(),0);
   assert(await app.locator('[data-topology-impact-report]').isDisabled());
   const total=(await app.locator('.topology-snapshot').innerText()).match(/([\d,]+) searchable CIs/)[1];
   assert.equal(await matching.getByRole('status').innerText(),total+' results');
   assert.equal(await app.getByRole('tab',{name:grouped?'Dependencies':'Business Impact',exact:true}).getAttribute('aria-selected'),'true');
   assert.equal(decodeURIComponent(new URL(app.url()).hash.slice(1)),base);
  }
  for(const label of ['Discovery Compliance Explorer','Discovery Tool Coverage','Risk Profile','Findings Register','Key Performance Indicators (KPIs)','Security Posture Indicators (SPIs)','Discovery Compliance Insights','Modelling Insights']){
   await app.locator('#workspace-navigation').getByRole('link',{name:label,exact:true}).click();await ready(label);
   assert.equal(await app.locator('#workspace [role="alert"]').count(),0,label+' could not load');
   if(label==='Risk Profile'){
    await app.getByRole('tab',{name:'Risk Profile',exact:true}).focus();
    await app.keyboard.press('ArrowRight');
    await app.getByRole('tabpanel',{name:'Remediation Priorities'}).waitFor();
    assert.equal(await app.getByRole('tab',{name:'Remediation Priorities'}).evaluate(el=>document.activeElement===el),true);
    await download(app.getByRole('button',{name:/Remediation report/i}),'.pdf');
   }
   if(label==='Findings Register') await checkFindingDevice(app, context);
   if(label==='Discovery Compliance Explorer') await checkDeviceMenu(app,context,app.locator('.device-drill-trigger').first(),['End Point Explorer']);
   if(label==='Discovery Compliance Explorer'||label==='Findings Register'){
    await download(app.getByRole('button',{name:'Export Excel',exact:true}),'.xlsx');
   }
   if(label.includes('Indicators')){
    const kpi=label.startsWith('Key Performance');
    const expectedHeaders=['Indicator','ICT Systems','Networks','Observed result','Compliance','Assessed','Reports'];
    const table=app.locator('.measures-results .endpoint-table').first();
    const headers=await table.locator(':scope > thead > tr > th .endpoint-column-trigger > span:first-child').allTextContents();
    assert.deepEqual(headers,expectedHeaders,label+' columns');
    await download(app.getByRole('button',{name:/^Generate .+ report$/}).first(),'.pdf');
    if(kpi){
      assert.equal(await table.locator('a.measure-assessment-link').count(),0);
      await app.getByRole('button',{name:'View ICT systems in scope for KPI-2'}).click();
      await app.getByRole('dialog').getByRole('table').waitFor();
      await app.keyboard.press('Escape');
      await download(app.getByRole('button',{name:'Generate KPI-2 non-compliance only report',exact:true}),'.pdf');
    }
   }
   if(label==='Security Posture Indicators (SPIs)'){
    await app.getByLabel('Active persona').selectOption({label:'Analyst'});
    await checkSpiBreakdowns(app,context);
    await app.getByLabel('Active persona').selectOption('');
   }
   if(label==='Discovery Tool Coverage'){
    await app.getByRole('button',{name:/^[1-9][\d,]* missing for /}).first().click();
    const missing=app.getByRole('dialog');
    await missing.getByRole('button',{name:'Export CSV'}).waitFor();
    await checkDeviceMenu(app,context,missing.locator('.device-drill-trigger').first(),['Topology Explorer']);
    await app.keyboard.press('Escape');
   }
  }
  for(const label of ['Installed Software Insights','End Point Insights','Security Vulnerability Insights']){
   await app.getByRole('link',{name:label,exact:true}).click();await ready(label);
   const images=app.locator('#workspace img');
   for(let i=0;i<await images.count();i++){
    await images.nth(i).scrollIntoViewIfNeeded();
    await images.nth(i).evaluate(image=>image.decode());
    assert.ok(await images.nth(i).evaluate(image=>image.naturalWidth>0));
   }
   const pdf=app.getByRole('button',{name:/PDF|Download report|Generate report/i});
   await download(pdf.first(),'.pdf');
   const anchor=app.locator('#workspace a[href^="#"]:not([href^="#/"])').first();
   if(await anchor.count()){
    const previous=app.url(),section=await anchor.getAttribute('href');await anchor.click();
    assert.equal(app.url(),previous+section);await app.goBack();assert.equal(app.url(),previous);
   }
  }
  await openBaseline();
  await app.getByLabel('Active persona').selectOption({label:'Analyst'});
  const secondWindow=context.waitForEvent('page');await guide.locator('#lab-launch button').click();const second=await secondWindow;
  await home(second);
  const secondToken=await second.evaluate(()=>window.name);assert.match(secondToken,/^tsaat-practice:[a-f0-9]{32}$/);assert.notEqual(secondToken,firstToken);assertPrivateLaunchUrl(second);
  const persona=await app.getByLabel('Active persona').inputValue();
  await app.reload();await ready();
  assert.equal(await app.getByLabel('Active persona').inputValue(),persona);
  assert.equal(await app.evaluate(()=>window.name.split(':',2).join(':')),firstToken);assertPrivateLaunchUrl(app);
  await app.getByLabel('Active persona').selectOption('');
  await openBaseline();
  await app.setViewportSize({width:390,height:844});
  await app.getByRole('button',{name:'Hide sidebar',exact:true}).click();
  await resetButton.waitFor({state:'hidden'});
  await app.screenshot({path:path.join(results,'practice-mobile.png'),fullPage:true,animations:'disabled'});
  assert.ok(await app.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Practice layout overflows mobile viewport');
  await checkTopologyPaths(app,visitBookmark,latest.snapshotDate);
  await app.getByRole('button',{name:'Show sidebar',exact:true}).click();
  await checkResetPosition();
  await app.setViewportSize({width:640,height:360});
  await checkResetPosition();
  const footerTop=(await labFooter.boundingBox()).y;
  const lastWorkspaceLink=sidebar.getByRole('link').last();
  await lastWorkspaceLink.scrollIntoViewIfNeeded();
  await lastWorkspaceLink.click({trial:true});
  await checkResetPosition();
  assert.ok(Math.abs((await labFooter.boundingBox()).y-footerTop)<=1,'The footer stays pinned while scrolling to the last workspace link');
  await app.setViewportSize({width:390,height:844});
  await app.getByRole('link',{name:'Installed Software Explorer',exact:true}).click();await ready('Installed Software Explorer');
  assert.equal(await app.getByRole('button',{name:'Hide sidebar',exact:true}).getAttribute('aria-expanded'),'true');
  await second.setViewportSize({width:390,height:844});
  await second.getByRole('link',{name:'Installed Software Explorer',exact:true}).click();
  await second.getByRole('heading',{name:'Select a workspace scope'}).waitFor();
  await second.getByRole('button',{name:'Show sidebar',exact:true}).waitFor();
  await visitBookmark(second,'/settings');
  await second.getByRole('heading',{name:'This feature has been retired'}).waitFor();
  await visitBookmark(second,'/login?next='+encodeURIComponent(initial));
  await second.getByRole('heading',{name:'End Point Explorer',exact:true}).waitFor();
  assert.equal(new URL(second.url()).hash,'#'+initial);
  await second.getByLabel('Active persona').selectOption({label:'Analyst'});
  const secondName=await second.evaluate(()=>window.name);
  const secondUrl=second.url();
  await openBaseline();
  await app.getByLabel('Active persona').selectOption({label:'Analyst'});
  const earlierDate=samples.find(sample=>sample.snapshotDate!==defaultDate).snapshotDate;
  await app.getByLabel('Data date').fill(earlierDate);
  await app.waitForFunction(date=>document.querySelector('.endpoint-total small')?.textContent.includes(date),earlierDate);
  await search.fill('reset test');
  await sidebar.locator('.workspace-group-toggle[aria-expanded="true"]').first().click();
  assert.ok(await sidebar.locator('.workspace-group-toggle[aria-expanded="false"]').count()>0);
  await resetButton.focus();
  await app.keyboard.press('Enter');
  await home(app);
  assert.equal(await app.getByLabel('Data date').inputValue(),defaultDate);
  assert.equal(await sidebar.locator('.workspace-group-toggle[aria-expanded="false"]').count(),0);
  assert.equal(await sidebar.locator('.workspace-nav-link').count(),16);
  await resetButton.waitFor();
  assert.equal(await app.evaluate(()=>window.name),firstToken);
  assert.equal(second.url(),secondUrl);
  assert.equal(await second.evaluate(()=>window.name),secondName);
  assert.equal(await second.getByLabel('Active persona').inputValue(),persona);
  await openBaseline();
  assert.equal(await search.inputValue(),'');
  assert.equal(Number((await app.locator('.endpoint-total strong').innerText()).replaceAll(',','')),expected(latest));
  // A blocked popup offers status only; retrying the launch button remains the only entry.
  assert.equal(await launch.isEnabled(),true);
  const pagesBeforeBlocked=context.pages().length;
  await guide.evaluate(()=>{window.__testNativeOpen=window.open;window.open=()=>null;});await launch.click();
  await guide.waitForFunction(()=>document.getElementById('launch-status')?.textContent.trim());
  assert.match(await guide.locator('#launch-status').innerText(),/blocked|pop.?up/i);
  assert.equal(await guide.locator('#launch-status a').count(),0);assert.equal(context.pages().length,pagesBeforeBlocked);
  await guide.evaluate(()=>{window.open=window.__testNativeOpen;delete window.__testNativeOpen;});
  const retryWindow=context.waitForEvent('page');await launch.click();const third=await retryWindow;await home(third);assertPrivateLaunchUrl(third);
  // A copied URL or standalone file must not bypass the guide's launch-button gate.
  async function denied(page){await page.getByRole('heading',{name:'Open the lab from the user guide',exact:true}).waitFor();assert.equal(await page.locator('#workspace').count(),0);}
  const copiedBlob=await context.newPage();await copiedBlob.goto(liveBlobUrl);await denied(copiedBlob);
  const copied=path.join(results,'isolated-practice.html');fs.writeFileSync(copied,bundle);const direct=await context.newPage();await direct.goto(pathToFileURL(copied).href);
  await denied(direct);await direct.reload();await denied(direct);
  await direct.goto(pathToFileURL(copied).href+'#/?learner=x@defence.gov.au');await denied(direct);
  // Closing the guide releases its Blob URLs. Reset must work in the open lab.
  await guide.close();
  await resetButton.click();
  await home(app);
  assert.deepEqual(requests,[],'Practice attempted network requests');assert.deepEqual(errors,[],'Browser errors');
  console.log('PASS: guide-only launch, native home and scope selection, five persona access matrices and bookmarked workspaces, sidebar lab reset, independent sessions, mobile and new-tab navigation, 16 workspace entries, '+samples.length+' snapshots, service/network/system/domain scopes, CMDB and topology, offline Excel and PDF exports.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
