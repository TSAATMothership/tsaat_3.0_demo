const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');

async function build() {
  const root = path.resolve(__dirname, '..');
  process.chdir(root);
  const encoder = execFileSync('python', ['-c', "import sys;sys.path.insert(0,'scripts');from build_overview_videos import encoder_path;print(encoder_path())"], {encoding:'utf8'}).trim();
  const staging = path.resolve('build/chapter-films');
  fs.mkdirSync(staging,{recursive:true});
  const context = vm.createContext({safe: value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')});
  for (const name of ['overview-concept-chapters','overview-concept']) {
    vm.runInContext(fs.readFileSync('src/'+name+'.js','utf8'),context);
  }
  const sections = vm.runInContext('c1Navigation.slice(3).map(({id,label})=>({id,label,...c1Film(c1Section(id))}))',context);
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720}});
    for (const section of sections) {
      if (process.argv.length > 2 && !process.argv.slice(2).includes(section.id)) continue;
      const inputs = [];
      for (const [index,scene] of section.scenes.entries()) {
        const story = section.id==='investigate'?'noncompliance':section.id;
        const art = section.id==='benefits'
          ? vm.runInContext('c1HeroArt()',context)
          : vm.runInContext('c1ChapterArt('+JSON.stringify(story)+','+scene.frame+','+scene.option+')',context);
        await page.setContent('<style>*{box-sizing:border-box}body{margin:0;background:#091722;color:#eef6f7;font:24px Segoe UI,Arial}main{padding:24px 48px}header{color:#8edfcc;font-weight:600}svg{display:block;width:100%;height:408px;margin:10px auto}h1{font-size:32px;margin:10px 0}p{margin:0;line-height:1.35}footer{position:absolute;bottom:18px;left:48px;height:4px;background:#7ce9d5}</style><main><header></header>'+art+'<h1></h1><p></p><footer></footer></main>');
        await page.locator('header').evaluate((n,t)=>n.textContent=t,section.label);
        await page.locator('h1').evaluate((n,t)=>n.textContent=t,scene.headline);
        await page.locator('p').evaluate((n,t)=>n.textContent=t,scene.body);
        await page.locator('footer').evaluate((n,w)=>n.style.width=w+'px',1184*(index+1)/section.scenes.length);
        const still = path.join(staging,section.id+'-'+index+'.png');
        await page.screenshot({path:still});
        inputs.push("file '"+path.basename(still)+"'","duration 7");
      }
      inputs.push(inputs.at(-2));
      const list = path.join(staging,section.id+'.txt');
      fs.writeFileSync(list,inputs.join('\n'));
      execFileSync(encoder,['-y','-loglevel','error','-f','concat','-safe','0','-i',list,'-t',String(section.duration),'-vf','fps=12','-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',path.join('guide',section.file)]);
      console.log(section.file,section.duration+'s');
    }
  } finally {await browser.close();}
}
build().catch(error=>{console.error(error);process.exitCode=1;});
