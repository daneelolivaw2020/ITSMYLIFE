import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const web = path.resolve('Android/web');
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(path.join(dir,entry.name)):[path.join(dir,entry.name)]);
const webFiles=walk(web).map(file=>path.relative(web,file).split(path.sep).join('/'));
const files = webFiles.filter(f => f.endsWith('.css'));
const source = files.map(f => fs.readFileSync(path.join(web, f), 'utf8')).join('\n');
const design = fs.readFileSync(path.join(web,'styles/system/design-system.css'), 'utf8');
const modules = files.filter(f => f !== 'styles/system/design-system.css').map(f => fs.readFileSync(path.join(web,f),'utf8'));
assert.equal([...design.matchAll(/^\s*--text-[\w-]+:\s*[\d.]+rem;/gm)].length, 8);
assert.equal([...design.matchAll(/^\s*--leading-[\w-]+:\s*[\d.]+;/gm)].length, 4);
assert(!/var\(--(?:font-size-|font-hud-|line-height-|color-detail-)/.test(source), 'Token histórico no migrado');
assert(!modules.some(css => /(?:^|[;{\n])\s*font-size\s*:\s*[^;{}]*\d(?:px|vw|cqw)/m.test(css)), 'Hay una escala tipográfica local');
assert(!modules.some(css => /(?:^|[;{\n])\s*line-height\s*:\s*(?:\d|\.)/m.test(css)), 'Hay un interlineado local');
assert(!modules.some(css => /#[\da-f]{3,8}\b/i.test(css)), 'Queda un color hexadecimal local');
assert(!modules.some(css => /(?:^|[;{\n])\s*font\s*:\s*[^;{}]*\d(?:px|vw|cqw)/m.test(css)), 'Hay un font shorthand fuera de escala');
console.log('CSS estático: ' + files.length + ' hojas; ocho roles tipográficos; cuatro interlineados.');

const runtime = process.env.CODEX_NODE_MODULES || path.join(process.env.USERPROFILE || '', '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules');
let require;
try { require = createRequire(path.join(runtime, 'playwright/package.json')); require.resolve('playwright'); }
catch { require = createRequire(import.meta.url); }
const { chromium } = require('playwright');
const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({...(fs.existsSync(chrome) ? {executablePath:chrome} : {}),headless:true});
try {
  // An isolated, disposable context: never use the user's persistent design profile.
  const page = await browser.newPage({viewport:{width:411,height:900},deviceScaleFactor:1});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const origin = process.env.ITSMYLIFE_TEST_URL || 'http://127.0.0.1:5577/';
  // Prove that editing the HTML alone changes the live HUD, without changing JS.
  await page.route('**/view-home-hud.html', async route => {
    const response = await route.fetch();
    const html = (await response.text()).replace('>SCORE</span>', '>SCORE TEST</span>');
    await route.fulfill({response,body:html});
  });
  // Swap two controls from different render groups in the HTML (not JavaScript).
  await page.route('**/view-backup-screen.html', async route => {
    const response=await route.fetch(),html=await response.text();
    const save=html.match(/<button data-view="backup-screen-mount-save"[^>]*>[^<]*<\/button>/)?.[0];
    const pick=html.match(/<button data-view="backup-screen-mount-pick"[^>]*>[^<]*<\/button>/)?.[0];
    assert(save&&pick);
    await route.fulfill({response,body:html.replace(save,'<!--SWAP-->').replace(pick,save).replace('<!--SWAP-->',pick)});
  });
  const routes = {'/':'marcador','/board':'tablero','/board/R01/01':'ficha','/board/R01/01?tab=tareas':'ficha','/board/R01/01?tab=notas':'ficha','/campaigns':'campaigns','/challenges':'challenges','/challenges/discovery':'challenges','/challenges/ignition':'challenges','/challenges/forge':'challenges','/forge':'forge','/forge/blocks':'forge','/forge/trackers':'forge','/forge/objectives':'forge','/forge/evolution':'forge','/forge/template':'forge','/forge/tree':'forge','/forge/wins':'forge','/forge/celebrations':'forge','/forge/gems':'forge','/lists':'lists','/lists/manage':'lists','/backup':'backup','/display':'display','/journal':'journal','/donna':'donna','/sleep-log':'sleep','/huawei':'huawei','/settings':'settings','/gem-hunting':'tool','/backlog':'tool','/ayuda':'documentation','/log/expenses':'tracker-log','/log/food-log':'tracker-log','/daily/history/expenses':'daily'};
  for (const [route,screen] of Object.entries(routes)) {
    await page.goto(origin+'#'+route);
    await page.waitForFunction(screen => document.body.dataset.screen===screen && document.querySelector('#main').children.length>0,screen);
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(150);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1), route+' desborda el viewport');
    assert(await page.evaluate(()=>[...document.styleSheets].every(s=>s.cssRules.length>0)), route+' contiene una hoja sin reglas');
    if (route==='/') {
      assert.equal(await page.locator('.hud-score-label').textContent(),'SCORE TEST');
      const map=await page.evaluate(async()=>{
        const files=[...document.querySelectorAll('meta[name="view-template"]')].map(meta=>meta.content),nodes=[],groups={};
        for(const file of files){
          const response=await fetch(file);if(!response.ok)throw Error(file);
          const doc=new DOMParser().parseFromString(await response.text(),'text/html');
          for(const template of doc.querySelectorAll('template[data-view-template]')){
            for(const node of template.content.querySelectorAll('[data-view]'))nodes.push(node.dataset.view);
            for(const slot of template.content.querySelectorAll('[data-place]')){const [id,index]=slot.dataset.place.split(':');(groups[id]??=[]).push(Number(index));}
          }
        }
        return {files,nodes,groups};
      });
      assert.deepEqual(map.files.sort(),webFiles.filter(file=>/^views\/[\w-]+\/view-[\w-]+\.html$/.test(file)).sort());
      assert.equal(map.nodes.length,new Set(map.nodes).size,'data-view duplicado');
      const scripts=webFiles.filter(file=>file.startsWith('scripts/')&&file.endsWith('.js')).map(file=>fs.readFileSync(path.join(web,file),'utf8')).join('\n');
      for(const [,id] of scripts.matchAll(/viewTemplates\.node\("([^"]+)"/g))assert(map.nodes.includes(id),'No existe data-view '+id);
      for(const [,id] of scripts.matchAll(/viewTemplates\.place\([^\n]*?, "([^"]+)", "(?:append|prepend|replaceChildren)"/g))assert(map.groups[id],'No existe data-place '+id);
      for(const [id,slots] of Object.entries(map.groups))assert.deepEqual(slots.sort((a,b)=>a-b),Array.from({length:slots.length},(_,i)=>i),'Grupo incompleto '+id);
      assert.equal(await page.locator('.hud-realm').count(),5);
      assert.equal(await page.locator('.hud-sprite').count(),27);
      assert.equal(await page.locator('.hud-score-segment').count(),3);
      assert(await page.locator('.hud-date').textContent());
      await page.locator('.hud-action').click();
      assert(await page.locator('#tools-drawer').evaluate(el=>el.open));
      await page.keyboard.press('Escape');
      await page.locator('.hud-realm').first().click();
      await page.waitForFunction(()=>document.body.dataset.screen==='tablero');
    }
    if (route==='/backup') {
      const changedOrder=await page.evaluate(()=>Boolean(document.querySelector('[data-view="backup-screen-mount-pick"]').compareDocumentPosition(document.querySelector('[data-view="backup-screen-mount-save"]'))&Node.DOCUMENT_POSITION_FOLLOWING));
      assert(changedOrder,'El orden de la plantilla HTML no llegó a la pantalla');
    }
    if (route==='/board') {
      const titles = await page.locator('.period-realm-title').evaluateAll(items=>items.map(el=>({text:el.textContent,size:parseFloat(getComputedStyle(el).fontSize)})));
      assert.equal(titles.length,5);
      assert(titles.every(t=>t.text.trim()&&t.size>=10), 'Títulos de reino invisibles tras migrar a rem');
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Chrome: '+Object.keys(routes).length+' rutas, 411 px, edición de texto y orden en HTML, cinco títulos de reino legibles, sin errores JS ni desbordamiento horizontal.');
} finally { await browser.close(); }
