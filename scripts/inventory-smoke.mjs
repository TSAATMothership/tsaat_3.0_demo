import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fork } from 'node:child_process';
import puppeteer from 'puppeteer-core';
import { initializeJsonStore, repositoryRoot } from './setup-json-store.mjs';
import { checkEndpointInsights } from './endpoint-insights-smoke.mjs';
import { checkVulnerabilityInsights } from './vulnerability-insights-smoke.mjs';
import { checkInstalledSoftwareInsights } from './installed-software-insights-smoke.mjs';
import { checkSoftwareInsightsPdf } from './software-insights-pdf-smoke.mjs';
import { checkInventoryInsightsReports } from './inventory-insights-report-smoke.mjs';
import { checkFindingsRegister } from './findings-register-smoke.mjs';
import { checkRiskProfiles } from './risk-profiles-smoke.mjs';
import { checkTopologyExplorer } from './topology-explorer-smoke.mjs';
import { checkSettingsRetirement } from './settings-retirement-smoke.mjs';
import { checkHeaderLayout } from './header-layout-smoke.mjs';
import { checkWorkspaceScopeNotice } from './workspace-scope-notice-smoke.mjs';
import { checkPersonas } from './personas-smoke.mjs';
import { checkPersonaCatalogue } from './persona-catalogue-smoke.mjs';
import { checkObservedMeasures } from './observed-measures-smoke.mjs';
import { checkDiscoveryCoverage } from './discovery-coverage-smoke.mjs';
import { checkDiscoveryDeviceMenus, openDeviceCmdb } from './device-drill-through-smoke.mjs';

const explorerViews = ['endpoints', 'installed-software', 'security-vulnerabilities', 'shadow-it', 'topology'];
const workspaceRoutes = [
  ...[...explorerViews, 'tools', 'compliance'].map(view => '/discovery-coverage?discoveryView=' + view),
  '/network-risk-profile',
  '/network-risk-profile?system=sys-1',
  '/network-risk-profile?riskView=scope',
  '/network-risk-profile?system=sys-1&riskView=scope',
  '/findings',
  '/measures?measuresTab=measures-kpi',
  '/measures?measuresTab=measures-spi',
  '/governance/installed-software-insights',
  '/governance/end-point-insights',
  '/governance/security-vulnerability-insights',
  '/governance/discovery-compliance-insights',
  '/governance/modelling-insights',
];

export async function checkWorkspaceLayout(page, { base, date }) {
  const sizes = [{ width: 1600, height: 1000 }, { width: 390, height: 844 }, { width: 1024, height: 600 }];
  const referenceBottoms = new Map();

  try {
    for (const route of [...workspaceRoutes, '/documents/generate']) {
      const isEndpointExplorer = route === workspaceRoutes[0];
      const url = new URL(route, base);
      if (!url.searchParams.has('system')) url.searchParams.set('network', 'net-1');
      url.searchParams.set('dataDate', date);
      if (route === '/documents/generate') {
        url.searchParams.set('source', '/api/networks/remediation-report?' + url.searchParams.toString());
      }
      await page.setViewport(sizes[0]);
      const response = await page.goto(url.href, { waitUntil: 'networkidle0', timeout: 120000 });
      assert.equal(response.status(), 200, route);
      await page.waitForSelector('dialog.loading-modal[open]', { hidden: true });
      if (route === '/documents/generate') {
        await page.waitForSelector('.document-generation-page button.endpoint-export:enabled');
      }

      for (const size of sizes) {
        const viewport = size.width + 'x' + size.height;
        const label = route + ' at ' + viewport;
        await page.setViewport(size);
        const layout = await page.$eval('#workspace', workspace => {
          const surface = workspace.querySelector(':scope > .workspace-page');
          const paddingBottom = parseFloat(getComputedStyle(workspace).paddingBottom);
          const finalPanel = surface?.matches('.endpoint-explorer, .coverage-explorer, .findings-page, .measures-page, .document-generation-page')
            ? surface.querySelector('.endpoint-results')
            : surface?.querySelector(':scope > [role="tabpanel"]:not([hidden]), :scope > .topology-workspace');
          const overflowing = [workspace, ...workspace.querySelectorAll('*')].filter(element => {
            if (!(element instanceof HTMLElement) || !element.clientWidth || element.scrollWidth <= element.clientWidth + 1) return false;
            const { overflowX } = getComputedStyle(element);
            return overflowX === 'auto' || overflowX === 'scroll';
          }).map(element => element.id || element.className || element.tagName);

          return {
            heading: surface?.querySelector('h1')?.textContent,
            surfaceBottom: surface?.getBoundingClientRect().bottom,
            frameBottom: workspace.getBoundingClientRect().bottom - paddingBottom,
            finalPanelBottom: finalPanel?.getBoundingClientRect().bottom,
            documentOverflow: document.documentElement.scrollWidth - window.innerWidth,
            workspaceOverflow: workspace.scrollWidth - workspace.clientWidth,
            overflowing,
          };
        });
        assert(layout.heading, label + ' renders its scoped view');
        assert(layout.documentOverflow <= 1 && layout.workspaceOverflow <= 1, label + ' fits the available width');
        assert.deepEqual(layout.overflowing, [], label + ' has no horizontal scrolling regions');
        if (isEndpointExplorer) {
          assert(Math.abs(layout.frameBottom - layout.finalPanelBottom) <= 1, label + ' table meets the workspace bottom');
          referenceBottoms.set(viewport, layout.finalPanelBottom);
        }
        assert(Math.abs(layout.surfaceBottom - referenceBottoms.get(viewport)) <= 1, label + ' meets the End Point Explorer bottom');
        if (layout.finalPanelBottom !== undefined) {
          assert(Math.abs(layout.finalPanelBottom - referenceBottoms.get(viewport)) <= 1, label + ' final panel meets the workspace bottom');
        }
      }
    }
  } finally {
    await page.setViewport(sizes[0]);
  }
  console.log(`Workspace layout matched End Point Explorer on ${workspaceRoutes.length} workspace views and the document page at desktop, narrow and short sizes.`);
}
/** Same compiled feature checks and selected history for both providers. All mutable stores are isolated. */
export async function checkInventoryRuntime(provider) {
  assert(['json','sql'].includes(provider));
  // Optional focused reruns leave the common routes/API/download/restart checks
  // enabled. Release/CI callers omit this variable and exercise every feature.
  const features = ['endpoint-insights','vulnerability-insights','software-insights','pdfs','topology','settings','discovery','measures','risk-profiles','findings'];
  const selected = new Set(process.env.TSAAT_SMOKE_FEATURES?.split(',').filter(Boolean) ?? features);
  assert(selected.size && [...selected].every(name => features.includes(name)), 'Unknown or empty TSAAT_SMOKE_FEATURES selection.');
  const database = process.env.TSAAT_EVIDENCE_PARITY_DATABASE;
  if (provider === 'sql') assert(/^TSAAT_EvidenceParity_[A-Za-z0-9_]+$/.test(database ?? ''), 'Select an explicitly disposable TSAAT_EvidenceParity_* database.');
  const build = provider === 'json' ? '.next-nosql' : '.next-sql';
  assert(fs.existsSync(path.join(repositoryRoot,build,'BUILD_ID')), 'Build the selected provider first.');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(),'tsaat-inventory-smoke-'));
  const artifacts = process.env.TSAAT_TEST_ARTIFACT_DIR;
  const env = { ...process.env, TSAAT_DATA_PROVIDER:provider, TSAAT_APP_DATABASE:database,
    TSAAT_SQL_TRUSTED_CONNECTION:'true', TSAAT_JSON_DATA_DIR:path.join(directory,'store') };
  if (provider === 'json') { env.SQLCMD_PATH=path.join(directory,'sql-must-not-run.exe'); await initializeJsonStore({target:env.TSAAT_JSON_DATA_DIR}); }
  else {
    fs.copyFileSync(path.join(repositoryRoot,'DB_config'),path.join(directory,'DB_config'));
    fs.mkdirSync(path.join(directory,'scripts'));
    fs.copyFileSync(path.join(repositoryRoot,'scripts/invoke-dpapi.ps1'),path.join(directory,'scripts/invoke-dpapi.ps1'));
  }
  const date=JSON.parse(fs.readFileSync(path.join(repositoryRoot,'data/current.json'),'utf8')).snapshotDate;
  const historicalDate=JSON.parse(fs.readFileSync(path.join(repositoryRoot,'data/snapshots/week-01.json'),'utf8')).snapshotDate;
  let server,browser,output='';
  async function start(){
    server=fork(path.join(repositoryRoot,'scripts/nosql-smoke-server.mjs'),[],{cwd:directory,env,execArgv:[],silent:true,windowsHide:true});
    server.stdout.on('data',bytes=>{output+=bytes;});server.stderr.on('data',bytes=>{output+=bytes;});
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('Compiled server start timed out: '+output.slice(-2000))),30000);
      server.once('message',message=>{clearTimeout(timer);resolve('http://localhost:'+message.port);});
      server.once('exit',code=>{clearTimeout(timer);reject(new Error('Compiled app exited: '+code));});
    });
  }
  async function stop(){if(server&&server.exitCode===null)await new Promise(resolve=>{
    const timer=setTimeout(()=>server.kill(),5000);server.once('exit',()=>{clearTimeout(timer);resolve();});server.send('stop');
  });}
  try {
    let base=await start();
    const executablePath=process.env.TSAAT_TEST_BROWSER||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(file=>fs.existsSync(file));
    assert(executablePath,'Set TSAAT_TEST_BROWSER.');
    browser=await puppeteer.launch({executablePath,headless:true});
    const page=await browser.newPage(),errors=[],authRequests=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('request',request=>{if(/\/api\/auth\//.test(request.url()))authRequests.push(request.url());});
    await page.setViewport({width:1600,height:1000});
    async function navigate(route,scope='network=net-1',selected=date){
      const response=await page.goto(base+route+(route.includes('?')?'&':'?')+scope+'&dataDate='+selected,{waitUntil:'networkidle0',timeout:120000});
      assert.equal(response.status(),200,route);await page.waitForSelector('dialog.loading-modal[open]',{hidden:true});
      assert(!await page.$('[data-nextjs-dialog-overlay]'),route);assert.deepEqual(errors,[],route);
    }
    const routes=[...workspaceRoutes,'/measures'];
    for(const route of routes)for(const [scope,selected]of [['network=net-1',date],['system=sys-1',historicalDate],['network=net-1&securityDomain=NONE',date]])await navigate(route,scope,selected);
    await checkWorkspaceLayout(page,{base,date});
    for(const route of ['/report','/cyber-cop','/governance/trends','/governance/insights','/governance/discovery-insights','/discovery-coverage?discoveryView=patch-management','/discovery-coverage?discoveryView=installed-software-insights']){
      await navigate(route);assert((await page.$eval('main',node=>node.textContent)).includes('retired'),route);
    }
    for(const route of ['/api/measures/settings','/api/report/summary','/api/discovery-coverage/overview-report','/api/settings/database'])assert.equal((await fetch(base+route)).status,410,route);
    const settingsBefore=await(await fetch(base+'/api/settings/personas')).json();
    assert.equal((await fetch(base+'/api/settings/personas',{method:'PUT',body:'not-json'})).status,405);
    for(const method of ['GET','PUT'])assert.equal((await fetch(base+'/api/discovery-tools/settings',{method})).status,410);
    await navigate('/discovery-coverage?discoveryView=endpoints');
    const cmdb = '.endpoint-results .device-drill-trigger';
    await openDeviceCmdb(page, cmdb);
    await page.waitForSelector('dialog.cmdb-scope-panel[open]');await page.keyboard.press('Escape');await page.waitForSelector('dialog.cmdb-scope-panel[open]',{hidden:true});
    assert(await page.$eval(cmdb,node=>node===document.activeElement),'CMDB focus returns to its trigger');
    const downloads=path.join(directory,'workbooks');fs.mkdirSync(downloads);
    const client=await page.createCDPSession();await client.send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});
    for(const view of explorerViews.slice(0,4)){
      await navigate('/discovery-coverage?discoveryView='+view);
      const previous=new Set(fs.readdirSync(downloads));
      const button=await page.$('button.endpoint-export');assert(button,view+' export');await button.click();
      const deadline=Date.now()+60000;let file;
      while(Date.now()<deadline){file=fs.readdirSync(downloads).find(name=>name.endsWith('.xlsx')&&!previous.has(name));if(file)break;await new Promise(resolve=>setTimeout(resolve,200));}
      assert(file,view+' browser workbook download');const bytes=fs.readFileSync(path.join(downloads,file));assert.equal(bytes.readUInt32LE(0),0x04034b50);
    }
    await client.detach();
    if(selected.has('endpoint-insights')) await checkEndpointInsights(page,{date,historicalDate,artifacts});
    if(selected.has('vulnerability-insights')) await checkVulnerabilityInsights(page,{date,historicalDate,artifacts});
    await navigate('/governance/installed-software-insights');
    if(selected.has('software-insights')) await checkInstalledSoftwareInsights(page,{date,historicalDate,artifacts});
    if(selected.has('pdfs')) {
      await checkSoftwareInsightsPdf(page,{date,historicalDate,directory:path.join(directory,'software-pdfs'),artifacts});
      await checkInventoryInsightsReports(page,{date,historicalDate,directory:path.join(directory,'inventory-pdfs'),artifacts});
    }
    if(selected.has('findings')) await checkFindingsRegister(page,{base,date,historicalDate,directory:path.join(directory,'findings-downloads')});
    if(selected.has('risk-profiles')) await checkRiskProfiles(page,{base,date,historicalDate,artifacts,directory:path.join(directory,'risk-profile-downloads')});
    if(selected.has('topology')) await checkTopologyExplorer(page,{date,historicalDate,artifacts,directory,provider});
    if(selected.has('measures')) await checkObservedMeasures(page,{base,date,historicalDate,artifacts,directory:path.join(directory,'measures-downloads')});
    if (selected.has('discovery')) {
      await checkDiscoveryCoverage(page, { base, date, historicalDate, artifacts, directory: path.join(directory, 'discovery-downloads') });
      await checkDiscoveryDeviceMenus(page, { base, date, historicalDate });
    }
    await navigate('/discovery-coverage?discoveryView=endpoints');
    if(selected.has('settings')) {
      await checkSettingsRetirement(page,{date,historicalDate,artifacts});await checkPersonas(page,{artifacts});await checkPersonaCatalogue(page);
      await checkHeaderLayout(page,{date,historicalDate,artifacts});
      await checkWorkspaceScopeNotice(page,{date,historicalDate,artifacts});
    }
    assert.deepEqual(errors,[]);assert.deepEqual(authRequests,[],'No authentication polling');
    await browser.close();browser=undefined;await stop();base=await start();
    assert.deepEqual(await(await fetch(base+'/api/settings/personas')).json(),settingsBefore);
    assert.equal((await fetch(base+'/api/discovery-tools/settings')).status,410);
    assert(!fs.existsSync(path.join(directory,'logindetails')));
    if(provider==='json')assert(!fs.existsSync(path.join(directory,'DB_config')),'No-SQL must not create SQL configuration');
    console.log(`Compiled ${provider} smoke passed: ${routes.length} views, current/historical/empty scopes, retired routes/APIs, inventory workbook downloads, CMDB keyboard focus, restart persistence; feature checks: ${[...selected].join(', ')}.`);
  } catch(error){console.error(output.slice(-3000));throw error;}
  finally{
    await browser?.close();await stop();
    assert(path.dirname(directory)===os.tmpdir()&&path.basename(directory).startsWith('tsaat-inventory-smoke-'));
    fs.rmSync(directory,{recursive:true,force:true});
  }
}
