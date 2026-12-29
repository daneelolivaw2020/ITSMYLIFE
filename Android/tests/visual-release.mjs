import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkCampaignEditor } from './campaign-editor.mjs';

const android=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const root=path.dirname(android);
const out=path.join(android,'build','visual-release');
const source=path.join(android,'web');
const packaged=path.join(android,'build','cut03-assets');
const version=fs.readFileSync(path.join(android,'AndroidManifest.xml'),'utf8').match(/versionName="([^"]+)"/)[1];
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
function files(folder){
 return fs.readdirSync(folder,{withFileTypes:true}).flatMap(entry=>{
  const name=path.join(folder,entry.name);return entry.isDirectory()?files(name):[name];
 });
}
function fingerprint(){
 const input=[...files(packaged),...files(source),...files(path.join(android,'src')),process.argv[1],path.join(android,'tests/campaign-editor.mjs'),
   path.join(android,'AndroidManifest.xml'),path.join(android,'docs','DESIGN_SYSTEM.md')];
 return createHash('sha256').update(JSON.stringify(input.sort().map(file=>[path.relative(root,file),hash(file)]))).digest('hex');
}
const receipt=path.join(out,'review.json'),manifest=path.join(out,'captures.json');
const verify=process.argv.includes('--verify');
const approval=process.argv.includes('--reviewed');
const current=fingerprint();
const viewport={width:411,height:834};
if(verify||approval){
 const captured=JSON.parse(fs.readFileSync(manifest));
 assert.equal(captured.source,current,'La fuente cambió después de capturar. Genera y revisa las capturas nuevas.');
 const images=Object.fromEntries(Object.keys(captured.images).map(name=>[name,hash(path.join(out,name+'.png'))]));
 assert.deepEqual(images,captured.images,'Las capturas cambiaron después de la prueba.');
 if(approval){
  fs.writeFileSync(receipt,JSON.stringify({version,source:current,images,viewport,reviewedAt:new Date().toISOString()},null,2));
  console.log('Revisión visual registrada para '+version);
  process.exit(0);
 }
 const reviewed=JSON.parse(fs.readFileSync(receipt));
 assert.equal(reviewed.version,version);
 assert.equal(reviewed.source,current,'Falta revisar visualmente la fuente actual.');
 assert.deepEqual(reviewed.images,images);
}

const modules=process.env.CODEX_NODE_MODULES||path.join(root,'node_modules');
const {chromium}=createRequire(path.join(modules,'playwright/package.json'))('playwright');
const mime={js:'text/javascript',json:'application/json',html:'text/html',css:'text/css',jpg:'image/jpeg',png:'image/png',webp:'image/webp',svg:'image/svg+xml',ttf:'font/ttf',md:'text/plain'};
const server=http.createServer((req,res)=>{
 const relative=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';
 if(relative.startsWith('fichas/')){
  const body=relative.endsWith('.json')?JSON.stringify({categoryId:'01',sectionStates:[],documents:[]}):
   '# Health\n\nTexto sintético para revisión.\n\n'+['Identity','Big Dream','Desired State','Good Life Standards','Transformations']
    .map(section=>'## '+section+'\n\nContenido de prueba.').join('\n\n');
  return res.writeHead(200,{'Content-Type':relative.endsWith('.json')?mime.json:mime.md}).end(body);
 }
 if(relative==='data/strategic-013.json'){
  const seeds=JSON.parse(fs.readFileSync(path.join(packaged,relative),'utf8'));
  const synthetic=seeds.map((row,index)=>({...row,name:'Tarea estratégica de prueba '+(index+1)}));
  return res.writeHead(200,{'Content-Type':mime.json}).end(JSON.stringify(synthetic));
 }
 const file=path.resolve(packaged,relative);
 if(!file.startsWith(packaged+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
 res.setHeader('Content-Type',mime[path.extname(file).slice(1)]||'application/octet-stream');
 res.end(fs.readFileSync(file));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.GAMIFY_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const page=await browser.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
const errors=[],images={};
fs.mkdirSync(out,{recursive:true});
try{
 page.setDefaultTimeout(5500);
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
 await page.clock.install({time:new Date('2026-12-16T18:00:00Z')});
 const open=async(route,selector)=>{await page.goto(base+'/#'+route);await page.locator(selector).first().waitFor();};
 const click=(name,scope=page)=>scope.getByRole('button',{name,exact:true}).first().click();
 const dialog=page.locator('dialog[open]:not([inert])');
 const capture=async(name,{strict=false,fullPage=false}={})=>{
  await page.evaluate(()=>document.fonts.ready);
  const issues=await page.evaluate(strict=>{
   const problems=[];
   if(document.documentElement.scrollWidth>innerWidth+1)problems.push('desbordamiento de página');
   const visible=el=>el.getClientRects().length>0;
   const active=[...document.querySelectorAll('dialog.cut-dialog[open]')].filter(visible);
   // Validate the shared dialog contract, not the obsolete 6 px frame.
   const probe=document.createElement('div');document.body.append(probe);
   probe.style.borderRadius='var(--radius-large)';
   probe.style.boxShadow='var(--shadow-dialog)';
   probe.style.backgroundColor='var(--color-panel-dark)';
   const expected={radius:getComputedStyle(probe).borderRadius,shadow:getComputedStyle(probe).boxShadow,dark:getComputedStyle(probe).backgroundColor};
   probe.remove();
   for(const el of active){
    const style=getComputedStyle(el),header=el.querySelector('.cut-dialog-header');
    if(parseFloat(style.borderTopWidth)!==0||style.borderRadius!==expected.radius)problems.push('marco de diálogo');
    if(style.boxShadow!==expected.shadow||style.boxShadow==='none')problems.push('relieve de diálogo');
    if(!header||getComputedStyle(header).backgroundColor!==expected.dark)problems.push('cabecera de diálogo fuera de paleta');
    if(el.getBoundingClientRect().width>innerWidth||el.scrollWidth>el.clientWidth+1)problems.push('desbordamiento de diálogo');
   }
   if([...document.querySelectorAll('select:not([hidden])')].some(visible))problems.push('selector sin personalizar');
   if(strict){
    if([...document.querySelectorAll('.ui-page input[type=date],dialog input[type=date]')].some(visible))problems.push('fecha sin personalizar');
    const top=document.querySelector('.ui-page .forge-header');
    const menu=top?.querySelector('[aria-label=Menú]');
    if(!menu||menu.getBoundingClientRect().right<innerWidth-16)problems.push('menú desalineado');
    if(top&&getComputedStyle(top).backgroundColor!==expected.dark)problems.push('cabecera fuera de paleta');
    for(const b of document.querySelectorAll('.ui-page .ui-action,.ui-segments button,.ui-nav-row')){
     if(visible(b)&&b.getBoundingClientRect().height<39)problems.push('área de toque: '+b.getAttribute('aria-label'));
    }
    const lum=rgb=>rgb.slice(0,3).map(v=>v/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4)
     .reduce((value,v,i)=>value+v*[0.2126,0.7152,0.0722][i],0);
    for(const control of document.querySelectorAll('.ui-action-primary,.ui-segments [aria-pressed=true],.ui-nav-row')){
     if(!visible(control)||control.disabled)continue;
     const style=getComputedStyle(control),pair=[style.color,style.backgroundColor].map(color=>lum(color.match(/[\d.]+/g).map(Number)));
     if((Math.max(...pair)+0.05)/(Math.min(...pair)+0.05)<4.5)problems.push('contraste: '+control.textContent);
    }
   }
   return problems;
  },strict);
  assert.deepEqual(issues,[],name+': '+issues.join(', '));
  const file=path.join(out,name+'.png');
  if(!verify)await page.screenshot({path:file,fullPage,animations:'disabled'});
  images[name]=hash(file);
 };
 await checkCampaignEditor({page,click,dialog,open,capture});
 assert.deepEqual(errors,[]);
 if(!verify)fs.writeFileSync(manifest,JSON.stringify({version,source:current,viewport,images},null,2));
 else assert.deepEqual(images,JSON.parse(fs.readFileSync(manifest)).images);
 console.log('Revisión automatizada: '+Object.keys(images).length+' escenas · '+viewport.width+' CSS px');
}finally{
 await browser.close();server.close();
}
