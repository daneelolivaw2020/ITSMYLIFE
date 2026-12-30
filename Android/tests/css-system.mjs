import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const web = path.resolve('Android/web');
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(path.join(dir,entry.name)):[path.join(dir,entry.name)]);
const webFiles=walk(web).map(file=>path.relative(web,file).split(path.sep).join('/'));
const files = webFiles.filter(f => f.endsWith('.css'));
const palette = fs.readFileSync(path.join(web,'design-system/colors.css'),'utf8');
const names = [...palette.matchAll(/^\s*(--color-[\w-]+):/gm)].map(m=>m[1]);
assert.equal(names.length,new Set(names).size,'Color duplicado');
const source = files.map(f => fs.readFileSync(path.join(web, f), 'utf8')).join('\n');
const design = fs.readFileSync(path.join(web,'design-system/design-system.css'), 'utf8');
const modules = files.filter(f => !['design-system/design-system.css','design-system/colors.css'].includes(f)).map(f => fs.readFileSync(path.join(web,f),'utf8'));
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
      assert.deepEqual(map.files.sort(),webFiles.filter(file=>/^(?:core|components|modules)\/.*\.html$/.test(file)).sort());
      assert.equal(map.nodes.length,new Set(map.nodes).size,'data-view duplicado');
      const scripts=webFiles.filter(file=>/^(core|components|modules)\//.test(file)&&file.endsWith('.js')).map(file=>fs.readFileSync(path.join(web,file),'utf8')).join('\n');
      for(const [,id] of scripts.matchAll(/viewTemplates\.node\("([^"]+)"/g))assert(map.nodes.includes(id),'No existe data-view '+id);
      for(const [,id] of scripts.matchAll(/viewTemplates\.place\([^\n]*?, "([^"]+)", "(?:append|prepend|replaceChildren)"/g))assert(map.groups[id],'No existe data-place '+id);
      for(const [id,slots] of Object.entries(map.groups))assert.deepEqual(slots.sort((a,b)=>a-b),Array.from({length:slots.length},(_,i)=>i),'Grupo incompleto '+id);
      assert.equal(await page.locator('.hud-realm').count(),5);
      assert.equal(await page.locator('.hud-sprite').count(),27);
      const hud=await page.evaluate(async()=>{
        const root=document.querySelector(".home-rows"),catalog=scoreEngine.catalog();
        const actual=await scoreEngine.homeModel(new Date(root.dataset.day+"T00:00:00Z"),catalog);
        const cells=[...root.querySelectorAll(".hud-sprite")];
        const matches=cells.every(cell=>cell.querySelector(".hud-category-value").textContent===scoreUI.formatAmount(actual.balance.categories[cell.dataset.todaySlot].net));
        const groups=[...root.querySelectorAll(".hud-realm")].map(group=>group.querySelectorAll(".hud-sprite").length);
        const lines=root.querySelectorAll(".hud-realm-line").length;
        const oldModel=scoreEngine.homeModel;
        const scenarios=[{net:0,normal:0,gold:0},{net:3,normal:0,gold:0},{net:5,normal:1,gold:0},{net:12,normal:1,gold:2},{net:-3,normal:0,gold:1},{net:2.5,normal:1,gold:0}];
        const synthetic={...actual,balance:{...actual.balance,categories:{...actual.balance.categories}}};
        for(let i=0;i<scenarios.length;i++)synthetic.balance.categories[cells[i].dataset.todaySlot]=scenarios[i];
        try {
          scoreEngine.homeModel=async()=>synthetic;
          await scoreUI.refreshHome();
          const cases=cells.slice(0,scenarios.length).map(cell=>({value:cell.querySelector(".hud-category-value").textContent,fill:cell.querySelector(".hud-category-meter").style.getPropertyValue("--category-progress"),state:cell.dataset.state,normal:!cell.querySelector(".hud-sprite-normal").hasAttribute("hidden"),gold:!cell.querySelector(".hud-sprite-gold").hasAttribute("hidden"),active:getComputedStyle(cell.querySelector(".hud-sprite-avatar")).backgroundColor===getComputedStyle(root.querySelector(".hud-net-cell")).backgroundColor}));
          const aligned=cells.every(cell=>{const bar=cell.querySelector(".hud-category-meter").getBoundingClientRect(),sprite=cell.querySelector(".hud-sprite-avatar").getBoundingClientRect();return Math.abs(bar.x-sprite.x)<0.5&&Math.abs(bar.width-sprite.width)<0.5;});
          return {matches,groups,lines,cases,aligned};
        } finally {scoreEngine.homeModel=oldModel;await scoreUI.refreshHome();}
      });
      assert(hud.matches&&hud.aligned);assert.deepEqual(hud.groups,[5,5,5,6,6]);assert.equal(hud.lines,5);
      assert.deepEqual(hud.cases.map(c=>[c.value,c.fill,c.state,c.normal,c.gold,c.active]),[
        ["0","0%","unrecorded",false,false,false],["3","60%","unrecorded",false,false,false],
        ["5","100%","earned",true,false,true],["12","100%","both",true,true,true],
        ["-3","0%","gold",false,true,false],["2.5","50%","earned",true,false,true]
      ]);
      console.log("HUD: neto canónico, alturas 0–5, gemas arriba, fondo rosa, alineación y actualización en vivo.");
      const surfaces=await page.evaluate(()=>{
        const probe=document.createElement('div');document.body.append(probe);
        const color=token=>{probe.style.backgroundColor='var('+token+')';return getComputedStyle(probe).backgroundColor;};
        const light=color('--color-panel-light'),dark=color('--color-panel-dark'),block=color('--color-block-background'),message=color('--color-home-messages');
        const root=getComputedStyle(document.documentElement),padding=root.getPropertyValue('--space-block-padding').trim();
        probe.style.borderRadius='var(--radius-small)';const radius=getComputedStyle(probe).borderRadius;
        probe.style.boxShadow='var(--shadow-outset)';const shadow=getComputedStyle(probe).boxShadow;
        probe.remove();
        const css=el=>getComputedStyle(el);
        const headers=[...document.querySelectorAll('.cut-section>summary')];
        const bodies=[...document.querySelectorAll('.cut-section>.cut-body,.cut-section>.daily-plan-rows')];
        const actualCards=[...document.querySelectorAll(".daily-plan-row,.cut-tracker,.cut-tile,.cut-task,.ui-quick-record")];
        const neutral=[...document.querySelectorAll('.cut-tracker:not([data-intense=true]),.cut-task:not([data-done=true])')];
        return {cards:actualCards.length>0&&actualCards.every(el=>css(el).boxShadow===shadow),headerRelief:headers.every(el=>css(el).boxShadow===shadow),headers:headers.length>0&&headers.every(el=>css(el).backgroundColor===light&&css(el).borderLeftWidth==='0px'),bodies:bodies.length>0&&bodies.every(el=>css(el).backgroundColor===block&&css(el).padding===padding),neutral:neutral.length>0&&neutral.every(el=>css(el).backgroundColor===light&&css(el).borderRadius===radius&&css(el).boxShadow===shadow),hud:css(document.querySelector('.hud-controls')).backgroundColor===dark,message:css(document.querySelector('.hud-messages')).backgroundColor===message&&css(document.querySelector('.hud-messages')).borderTopWidth==='0px',removed:!root.getPropertyValue('--color-home-messages-edge').trim()};
      });
      for(const [role,ok] of Object.entries(surfaces))assert(ok,'Superficie incorrecta: '+role);
      assert.equal(await page.locator('.hud-score-segment').count(),3);
      assert(await page.locator('.hud-date').textContent());
      const headersFlat=await page.locator('.cut-section > summary button').evaluateAll(els=>els.length>0&&els.every(el=>getComputedStyle(el).boxShadow==='none'));
      assert(headersFlat,'Iconos de cabecera con relieve');
      // Real Home controls, using only synthetic records in the disposable context.
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.evaluate(async()=>{
        const day=cutData.today();
        for(const kind of ['due','future'])await taskRecords.save(day,{name:'UI test '+kind,description:'',rewards:[],reserve:{kind,...(kind==='due'?{day}:{})}});
        await cutData.writeEvent('expenses',day,{time:'08:00',description:'UI test',amount:68,necessary:true});
        await cutData.writeEvent('food-log',day,{time:'08:00',description:'UI test',amount:0});
        window.dispatchEvent(new Event('gamify-daily-changed'));
      });
      await page.waitForFunction(()=>document.querySelector('[data-module="due-tasks"] .cut-task')&&document.querySelector('[data-module="future-tasks"] .cut-task')&&[...document.querySelectorAll('.ui-quick-record-total')].some(el=>el.textContent.includes('68')));
      const homeDetails=await page.evaluate(()=>{
        const css=getComputedStyle,probe=document.createElement('div');document.body.append(probe);
        const color=token=>{probe.style.color='var('+token+')';return css(probe).color;};
        const green=color('--color-success-soft'),activeGreen=color('--color-momentum'),blue=color('--color-accent'),white=color('--color-white');probe.remove();
        const opened=[...document.querySelectorAll('.cut-section')].map(el=>[el,el.open]);
        try{
          opened.forEach(([el])=>el.open=true);
          const progress=[...document.querySelectorAll('.cut-section>summary>progress')];
          const rail=progress.length>0&&progress.every(el=>css(el).height==='12px'&&css(el).padding==='4px'&&css(el).boxShadow.includes('inset'));
          const row=document.querySelector('.daily-plan-row'),toggle=row.querySelector('.plan-complete'),previous=row.dataset.done,pressed=toggle.getAttribute('aria-pressed');
          toggle.setAttribute('aria-pressed','false');
          const empty=css(toggle).borderRadius==='50%'&&css(toggle).boxShadow.includes('inset')&&css(toggle.querySelector('svg')).visibility==='hidden';
          toggle.setAttribute('aria-pressed','true');row.dataset.done='true';
          const completed=css(row).backgroundColor===green&&css(toggle).backgroundColor===activeGreen&&css(toggle.querySelector('svg')).color===white&&css(toggle.querySelector('svg')).visibility==='visible'&&toggle.querySelector('svg').querySelector('circle')===null;
          row.dataset.done=previous;toggle.setAttribute('aria-pressed',pressed);
          const condition=document.querySelector('.cut-conditions input[type=checkbox]');const original=condition?.checked;
          if(condition)condition.checked=true;
          const conditions=Boolean(condition&&css(condition).backgroundColor===blue&&css(condition).color===white&&css(condition).borderRadius==='50%'&&css(condition).boxShadow.includes('inset'));
          if(condition)condition.checked=original;
          const rows=['todo','due-tasks','future-tasks'].map(id=>document.querySelector('[data-module="'+id+'"] .cut-task'));
          const boxes=rows.map(row=>row.getBoundingClientRect());
          const aligned=boxes.every(box=>box.x===boxes[0].x&&box.width===boxes[0].width)&&rows.every(row=>css(row.querySelector('.ui-sort-handle')).position==='static'&&css(row.querySelector('.lists-check')).boxShadow.includes('inset')&&css(row.querySelector('.lists-check')).width==='20px');
          const adds=[...document.querySelectorAll('.ui-add-task')],sizes=adds.map(el=>el.getBoundingClientRect());
          const buttons=adds.length===2&&sizes.every(r=>r.width===sizes[0].width&&r.height===sizes[0].height)&&adds.every(el=>css(el).backgroundImage.includes('linear-gradient')&&css(el).color===white);
          const totals=[...document.querySelectorAll('.ui-quick-record-total')].map(el=>el.textContent);
          const dividerHandles=[...document.querySelectorAll('.cut-divider .ui-sort-handle')];const flatHandles=dividerHandles.length>0&&dividerHandles.every(el=>css(el).backgroundColor==='rgba(0, 0, 0, 0)'&&css(el).boxShadow==='none');
          return {rail,empty,completed,conditions,aligned,buttons,flatHandles,totals:totals.some(s=>s.includes('68.00'))&&totals.includes('1 registro')};
        }finally{opened.forEach(([el,open])=>el.open=open);}
      });
      for(const [role,ok] of Object.entries(homeDetails))assert(ok,'Detalle Home incorrecto: '+role);
      console.log('Home: progreso inset, objetivos verdes, condiciones azules, listas alineadas, Add Task y totales.');
      const objectives=page.locator('[data-module=objectives]');
      if(!await objectives.evaluate(el=>el.open))await objectives.locator('summary').click();
      await objectives.locator('.plan-edit').first().click();
      await page.waitForSelector('dialog[open] .ui-action-pair');
      assert.equal(await page.locator('dialog[open] .ui-action-pair button').count(),2);
      assert(await page.locator('dialog[open] .ui-award').first().evaluate(el=>getComputedStyle(el).boxShadow!=='none'));
      await page.keyboard.press('Escape');
      const trackerBlock=page.locator('[data-module=trackers]');
      if(!await trackerBlock.evaluate(el=>el.open))await trackerBlock.locator('summary').click();
      await trackerBlock.locator('.ui-quick-record button').first().click();
      await page.waitForSelector('dialog[open] .cut-next');
      const footerStyles=await page.locator('dialog[open] .cut-footer button').evaluateAll(els=>els.map(el=>({label:el.textContent,gradient:getComputedStyle(el).backgroundImage,shadow:getComputedStyle(el).boxShadow})));
      assert.equal(footerStyles.length,3);assert(footerStyles.every(el=>el.gradient.includes('linear-gradient')&&el.shadow.includes('inset')));assert.equal(new Set(footerStyles.map(el=>el.gradient)).size,3);
      await page.keyboard.press('Escape');
      await trackerBlock.locator('.tracker-name').first().click();
      await page.waitForSelector('dialog[open] .ui-record-actions');
      const trackerDetail=await page.evaluate(()=>{
        const dialog=document.querySelector('dialog[open]'),css=getComputedStyle,probe=document.createElement('div');document.body.append(probe);
        const color=token=>{probe.style.color='var('+token+')';return css(probe).color;};
        const white=color('--color-white'),green=color('--color-momentum'),red=color('--color-resistance');
        probe.style.borderRadius='var(--radius-control)';const radius=css(probe).borderRadius;probe.remove();
        const buttons=[...dialog.querySelectorAll('.ui-record-actions button')];
        const rules=dialog.querySelector('.tracker-editor-rules');
        if(!rules)return false;
        const sample=document.createElement('li');rules.append(sample);
        cutUI.reward(sample,{categoryId:scoreEngine.catalog().categories[0].id,points:3,penalty:2},true);
        const avatar=sample.querySelector('img'),amount=sample.querySelector('.reward-momentum'),penalty=sample.querySelector('.reward-resistance');
        const ok=buttons.length>=2&&buttons.every(el=>css(el).width===css(el).height&&css(el).borderRadius===radius&&css(el).backgroundColor===white&&css(el).boxShadow!=='none')&&css(avatar).width==='25px'&&css(avatar).height==='25px'&&css(amount).color===green&&css(penalty).color===red;
        sample.remove();return ok;
      });
      assert(trackerDetail,'Botones o recompensas del editor de tracker');
      await page.keyboard.press('Escape');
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
      const board=await page.evaluate(()=>{
        const probe=document.createElement('div');document.body.append(probe);probe.style.cssText='background:var(--color-panel-light);box-shadow:var(--shadow-outset)';
        const style=getComputedStyle(probe),light=style.backgroundColor,raised=style.boxShadow;probe.remove();
        const days=[...document.querySelectorAll('.period-day-label')],rows=[...document.querySelectorAll('.period-category')],heads=[...document.querySelectorAll('.period-realm-toggle')];
        const cards=rows.concat(heads);
        return {count:rows.length===27&&days.length===14,raised:cards.every(el=>getComputedStyle(el).backgroundColor===light&&getComputedStyle(el).boxShadow===raised),inset:[...document.querySelectorAll('.period-cell[data-state=none]')].every(el=>getComputedStyle(el).boxShadow.includes('inset')),aligned:rows.every(row=>[...row.querySelectorAll('.period-cell')].every((cell,i)=>Math.abs(cell.getBoundingClientRect().x-days[i].getBoundingClientRect().x)<.5))};
      });
      for(const [part,ok] of Object.entries(board))assert(ok,'Gem Board: '+part);
      await page.locator('.period-realm-toggle').first().click();
      assert(await page.locator('.period-rows').first().isHidden(),'Reino no colapsa');
      await page.locator('.period-realm-toggle').first().click();
      assert(await page.locator('.period-rows').first().isVisible(),'Reino no se expande');
      console.log('Gem Board: 27 tarjetas, 5 cabeceras, 14 fechas alineadas y casillas inset.');

      assert(titles.every(t=>t.text.trim()&&t.size>=10), 'Títulos de reino invisibles tras migrar a rem');
    }
  }
  // Traverse the real drawer actions, not just hashes, and verify the shared surface roles.
  const drawerRoutes = {home:'marcador',forge:'forge',lists:'lists',journal:'journal','gem-hunting':'tool',backlog:'tool',display:'display',campaigns:'campaigns',challenges:'challenges',board:'tablero',review:'journal',huawei:'huawei',expenses:'tracker-log','food-log':'tracker-log',help:'documentation',settings:'settings'};
  const drawerRaised = {forge:'.forge-section-content',journal:'.journal-summary > summary','gem-hunting':'.cut-hunt-category > summary',display:'.display-toggle',review:'.journal-summary > summary',huawei:'.health-reading',help:'.ui-nav-row',settings:'.display-toggle'};
  for (const [action,screen] of Object.entries(drawerRoutes)) {
    await page.goto(origin+'#/');
    await page.locator('.hud-action').click();
    await page.locator('#tools-drawer[open] [data-action="'+action+'"]').click();
    await page.waitForFunction(screen=>document.body.dataset.screen===screen && document.querySelector('#main').children.length>0,screen);
    if(drawerRaised[action]) {
      const card=page.locator(drawerRaised[action]).first();await card.waitFor();
      assert(await card.evaluate(el=>{
        const probe=document.createElement('div');probe.style.backgroundColor='var(--color-panel-light)';probe.style.boxShadow='var(--shadow-outset)';document.body.append(probe);
        const expected=getComputedStyle(probe), actual=getComputedStyle(el);
        const matches=actual.backgroundColor===expected.backgroundColor && actual.boxShadow===expected.boxShadow;probe.remove();return matches;
      }),action+': tarjeta sin superficie compartida');
    }
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),action+': desborda');
  }
  console.log('Drawer: 16 destinos reales, superficies compartidas y sin desbordamiento.');
  // Check every Forge destination and its principal editor without saving changes.
  async function forgeCheck(route,selector,click=null){
    await page.goto(origin+'#'+route);await page.waitForSelector(selector);
    if(click){await page.locator(click).first().click();await page.waitForSelector('dialog[open]');}
    const result=await page.evaluate(modal=>{
      const css=getComputedStyle,scope=modal?[...document.querySelectorAll('dialog[open]')].at(-1):document.querySelector('main');
      const visible=el=>el.getClientRects().length>0&&!el.closest('[hidden]');
      const probe=document.createElement('div');probe.style.backgroundColor='var(--color-panel-light)';probe.style.borderRadius='var(--radius-control)';document.body.append(probe);
      const light=css(probe).backgroundColor,radius=css(probe).borderRadius;probe.remove();
      const checks=[...scope.querySelectorAll('input[type=checkbox]')].filter(visible);
      const rows=[...scope.querySelectorAll('.cut-manager-row,.forge-section-content,.ui-nav-row')].filter(visible);
      return {checks:checks.every(el=>css(el).borderRadius==='50%'&&css(el).boxShadow.includes('inset')&&css(el).width===css(el).height),rows:rows.every(el=>css(el).backgroundColor===light&&css(el).borderRadius===radius&&css(el).boxShadow!=='none'),overflow:document.documentElement.scrollWidth<=innerWidth+1};
    },Boolean(click));
    for(const [part,ok]of Object.entries(result))assert(ok,'Forge '+route+': '+part);
    if(click)await page.keyboard.press('Escape');
  }
  await forgeCheck('/forge','.forge-section-content');
  assert(await page.locator('.forge-section-content>svg:first-child').evaluateAll(els=>els.length===11&&els.every(el=>getComputedStyle(el).boxShadow==='none')));
  for(const section of ['blocks','objectives','trackers','evolution','template','tree','wins','celebrations','gems']){
    await forgeCheck('/forge/'+section,'.cut-manager-row');
    if(section!=='blocks')await forgeCheck('/forge/'+section,'.cut-manager-row','.cut-manager-title');
  }
  await forgeCheck('/challenges/forge','.challenge-form','.ui-nav-row');
  await forgeCheck('/campaigns?edit=1','.campaign-page','button[aria-label="Nueva campaña"]');
  console.log('Forge: 11 destinos y editores principales, casillas redondas, tarjetas elevadas e iconos planos.');
  await page.goto(origin+'laboratory/index.html');
  await page.waitForFunction(count=>document.querySelectorAll('.lab-swatch').length===count,names.length);
  assert.equal(await page.locator('#lab-status').textContent(),'');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const relief = await page.evaluate(()=>{
    const style=selector=>getComputedStyle(document.querySelector(selector));
    const buttons=[...document.querySelectorAll("#relief .neu-btn--graphite,#relief .neu-btn--blue,#relief .neu-btn--pink")];
    return {outset:style("#relief .neu-outset").boxShadow!=="none"&&style("#relief .neu-outset").boxShadow.includes("inset"),inset:style("#relief .neu-inset").boxShadow.includes("inset"),variants:buttons.length===3&&buttons.every(b=>getComputedStyle(b).backgroundImage.includes("linear-gradient")&&getComputedStyle(b).boxShadow.includes("inset")),pill:parseFloat(style("#relief .neu-btn--reward-pill").borderRadius)>100,field:style("[data-sample=fields] input").boxShadow.includes("inset")};
  });
  for(const [kind,ok] of Object.entries(relief))assert(ok,"Relieve incorrecto: "+kind);
  const check=page.locator("#relief input[type=checkbox]").first();
  await check.check();assert(await check.isChecked());await check.uncheck();assert(!await check.isChecked());
  const raised=page.locator("#relief .neu-btn--blue");await raised.scrollIntoViewIfNeeded();const beforePress=await raised.evaluate(el=>getComputedStyle(el).boxShadow);
  await raised.hover();await page.mouse.down();await page.waitForTimeout(200);
  const pressed=await raised.evaluate(el=>getComputedStyle(el).boxShadow);await page.mouse.up();
  assert(pressed!==beforePress&&pressed.includes("inset"),"Boton no cambia al pulsar");
  await page.getByRole("button",{name:"Abrir diálogo"}).click();
  const modalStyles=await page.locator("dialog[open] .cut-footer button").evaluateAll(els=>els.length>0&&els.every(el=>getComputedStyle(el).backgroundImage.includes("linear-gradient")&&getComputedStyle(el).boxShadow.includes("inset")));
  assert(modalStyles,"Botones del dialogo sin bisel");
  assert.equal(await page.locator('dialog[open]').count(),1);
  await page.getByRole('button',{name:'Cancelar'}).click();
  console.log('Laboratorio: '+names.length+' colores, plantillas compartidas y diálogo funcional.');
  assert.deepEqual(errors,[]);
  console.log('Chrome: '+Object.keys(routes).length+' rutas, 411 px, edición de texto y orden en HTML, cinco títulos de reino legibles, sin errores JS ni desbordamiento horizontal.');
} finally { await browser.close(); }
