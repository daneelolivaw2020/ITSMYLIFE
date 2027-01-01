import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const web = path.resolve('Android/web');
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(path.join(dir,entry.name)):[path.join(dir,entry.name)]);
const webFiles=walk(web).map(file=>path.relative(web,file).split(path.sep).join('/'));
const files = webFiles.filter(f => f.endsWith('.css'));
const templates=webFiles.filter(file=>/^(?:core|components|modules)\//.test(file)&&file.endsWith('.html'));
for(const file of templates)assert(!/data-(?:view|place|order)=|data-view-template/.test(fs.readFileSync(path.join(web,file),'utf8')),'Plantilla antigua: '+file);
const allScripts=webFiles.filter(file=>/^(?:core|components|modules)\//.test(file)&&file.endsWith('.js')).map(file=>fs.readFileSync(path.join(web,file),'utf8')).join('\n');
assert(!/viewTemplates\.(?:node|place)\s*\(/.test(allScripts),'Cargador anterior en uso');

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
async function checkFinalMigrated(page,origin){
  // Newly migrated modules: isolated records, no native integration or network writes.
  await page.goto(origin+'#/settings');await page.locator('.ui-settings-panel').waitFor();
  await page.getByRole('switch',{name:'Sound Effects'}).uncheck();await page.getByRole('button',{name:'Guardar',exact:true}).click();
  assert.equal(await page.evaluate(()=>cutFeedback.settings().enabled),false);
  await page.goto(origin+'#/backlog');await page.getByRole('button',{name:'Capturar asunto'}).click();
  await page.getByRole('textbox',{name:'Asunto o información'}).fill('Synthetic backlog');await page.getByRole('button',{name:'Guardar',exact:true}).click();await page.getByText('Synthetic backlog',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Editar asunto'}).click();await page.getByRole('textbox',{name:'Asunto o información'}).fill('Synthetic updated');await page.getByRole('button',{name:'Guardar',exact:true}).click();await page.getByText('Synthetic updated',{exact:true}).waitFor();
  await page.goto(origin+'#/gem-hunting');await page.locator('.cut-hunt-category').first().waitFor();assert.equal(await page.locator('.cut-hunt-category').count(),27);await page.locator('.cut-hunt-category summary').first().click();await page.getByRole('button',{name:'Explicar resultados'}).first().click();await page.locator('dialog[open]').waitFor();await page.keyboard.press('Escape');
  await page.evaluate(async()=>{const now=new Date().toISOString(),message={id:'synthetic-donna',mode:'manual',slot:null,day:cutData.today(),createdAt:now,sourcePublishedAt:now,title:'Synthetic Donna',body:'Synthetic body',suggestions:['Synthetic suggestion'],sections:[{kind:'analytical',items:[{id:'synthetic-item',kind:'observation',title:'Synthetic item',body:'Synthetic observation'}]}]};const row={...donnaData.empty(),messages:donnaData.messages({schema:'itsmylife.donna.output',messages:[message]}).map(m=>({...m,read:false}))};await cutData.store.change(()=>({put:[row]}));});
  await page.goto(origin+'#/donna');await page.reload();await page.getByText('Synthetic observation',{exact:true}).waitFor();await page.locator('.donna-rating-buttons [data-rating="accurate"]').click();await page.locator('.donna-comment').fill('Synthetic feedback');await page.locator('.donna-save').click();await page.getByText('Pendiente',{exact:true}).waitFor();
  assert.equal(await page.evaluate(async()=>donnaFeedback.rowOf(await cutData.store.readAll()).events.at(-1).comment),'Synthetic feedback');
  await page.goto(origin+'#/');await page.locator('.home-rows').waitFor();
  await page.evaluate(()=>{const day=document.querySelector('.home-rows').dataset.day,base={day,categories:{'01':{net:0,normal:false,gold:0},'02':{net:0,normal:false,gold:0}},momentum:0,resistance:0};cutFeedback.change(base,{...base, categories:{'01':{net:5,normal:true,gold:0},'02':{net:0,normal:false,gold:0}},momentum:5});});
  await page.locator('.ui-gem-takeover[open]').waitFor();assert(await page.locator('.ui-takeover-category').textContent());await page.evaluate(()=>cutFeedback.close());
  await page.evaluate(()=>{const day=document.querySelector('.home-rows').dataset.day,base={day,categories:{'01':{net:0,normal:false,gold:0},'02':{net:0,normal:false,gold:0}},momentum:0,resistance:0};cutFeedback.change(base,{...base,categories:{'01':{net:5,normal:true,gold:0},'02':{net:5,normal:true,gold:0}},momentum:10});});await page.locator('.ui-gem-group[open]').waitFor();assert.equal(await page.locator('.cut-gem-card').count(),2);await page.evaluate(()=>cutFeedback.close());
  await page.evaluate(()=>cutFeedback.evolution({key:'synthetic-level',categoryId:'01',level:2,previousLevel:1,name:'Synthetic level',description:'Synthetic achievement',results:[]}));await page.getByText('Synthetic level',{exact:true}).waitFor();await page.getByRole('button',{name:'Continue'}).click();
  console.log('Tools, Donna y Settings: edición, evaluación, preferencias y tres celebraciones sintéticas.');
}
const browser = await chromium.launch({...(fs.existsSync(chrome) ? {executablePath:chrome} : {}),headless:true});
try {
  // An isolated, disposable context: never use the user's persistent design profile.
  const page = await browser.newPage({viewport:{width:411,height:900},deviceScaleFactor:1});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const origin = process.env.ITSMYLIFE_TEST_URL || 'http://127.0.0.1:5577/';
  if(process.argv.includes('--final-migrated')){
    await checkFinalMigrated(page,origin);assert.deepEqual(errors,[]);
  }else{
  // Prove that editing the HTML alone changes the live HUD, without changing JS.
  await page.route('**/view-home-hud.html', async route => {
    const response = await route.fetch();
    const html = (await response.text()).replace('>SCORE</span>', '>SCORE TEST</span>');
    await route.fulfill({response,body:html});
  });
  // Swap two complete-template controls in the HTML (not JavaScript).
  await page.route('**/view-backup-screen.html', async route => {
    const response=await route.fetch(),html=await response.text();
    const save=html.match(/<button data-hook="save"[^>]*>[^<]*<\/button>/)?.[0];
    const pick=html.match(/<button data-hook="pick"[^>]*>[^<]*<\/button>/)?.[0];
    assert(save&&pick);
    await route.fulfill({response,body:html.replace(save,'<!--SWAP-->').replace(pick,save).replace('<!--SWAP-->',pick)});
  });
  const routes = {'/':'marcador','/board':'tablero','/board/R01/01':'ficha','/board/R01/01?tab=ficha':'ficha','/board/R01/01?tab=acciones':'ficha','/board/R01/01?tab=progreso':'ficha','/board/R01/01?tab=tareas':'ficha','/board/R01/01?tab=notas':'ficha','/campaigns':'campaigns','/challenges':'challenges','/challenges/discovery':'challenges','/challenges/ignition':'challenges','/challenges/forge':'challenges','/forge':'forge','/forge/blocks':'forge','/forge/trackers':'forge','/forge/objectives':'forge','/forge/evolution':'forge','/forge/template':'forge','/forge/tree':'forge','/forge/wins':'forge','/forge/celebrations':'forge','/forge/gems':'forge','/lists':'lists','/lists/manage':'lists','/backup':'backup','/display':'display','/journal':'journal','/donna':'donna','/sleep-log':'sleep','/huawei':'huawei','/settings':'settings','/gem-hunting':'tool','/backlog':'tool','/ayuda':'documentation','/log/expenses':'tracker-log','/log/food-log':'tracker-log','/daily/history/expenses':'daily'};
  for (const [route,screen] of Object.entries(routes)) {
    await page.goto(origin+'#'+route);
    await page.waitForFunction(screen => document.body.dataset.screen===screen && document.querySelector('#main').children.length>0,screen);
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(150);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1), route+' desborda el viewport');
    assert(await page.evaluate(()=>[...document.styleSheets].every(s=>s.cssRules.length>0)), route+' contiene una hoja sin reglas');
    if (['/huawei','/journal','/lists','/lists/manage','/sleep-log'].includes(route)) {
      const cards=await page.evaluate(()=>{
        const probe=document.createElement('div');probe.style.backgroundColor='var(--color-panel-light)';probe.style.borderRadius='var(--radius-control)';probe.style.boxShadow='var(--shadow-outset)';document.body.append(probe);
        const ref=getComputedStyle(probe),nodes=[...document.querySelectorAll('.ui-page-card:not([data-done=true])')].filter(el=>el.getClientRects().length&&!el.closest('[hidden]'));
        const invalid=nodes.filter(el=>{const css=getComputedStyle(el);return css.backgroundColor!==ref.backgroundColor||css.borderRadius!==ref.borderRadius||css.boxShadow!==ref.boxShadow;}).map(el=>el.className);probe.remove();return invalid;
      });
      assert.deepEqual(cards,[],route+': superficie de tarjeta compartida');
    }
    if (route==='/') {
      assert.equal(await page.locator('.hud-score-label').textContent(),'SCORE TEST');
      const map=await page.evaluate(async()=>{
        const files=[...document.querySelectorAll('meta[name="view-template"]')].map(meta=>meta.content),layouts=[];
        for(const file of files){
          const response=await fetch(file);if(!response.ok)throw Error(file);
          const doc=new DOMParser().parseFromString(await response.text(),'text/html');
          for(const template of doc.querySelectorAll('template[id]'))layouts.push(template.id);
        }
        return {files,layouts};
      });
      assert.deepEqual(map.files.sort(),webFiles.filter(file=>/^(?:core|components|modules)\/.*\.html$/.test(file)).sort());
      assert.equal(map.layouts.length,new Set(map.layouts).size,'Plantilla completa duplicada');
      const scripts=webFiles.filter(file=>/^(core|components|modules)\//.test(file)&&file.endsWith('.js')).map(file=>fs.readFileSync(path.join(web,file),'utf8')).join('\n');
      for(const [,id] of scripts.matchAll(/viewTemplates\.(?:clone|fragment)\(['"]([^'"]+)['"]/g))assert(map.layouts.includes(id),'No existe plantilla completa '+id);
      const common=await page.evaluate(()=>{
        let activated=0;const extra=document.createElement('strong');extra.textContent='42%';
        const row=components.navRow('Demo','Map',()=>activated++,'Synthetic',{trailing:extra});row.click();
        const states=['pending','done','failed'].map(state=>{const control=components.completionButton('Demo',state,()=>activated++);control.click();return [control.dataset.state,control.getAttribute('aria-pressed'),control.querySelectorAll('svg').length];});
        const table=components.dataTable('Demo',['Date','Value'],[['2027-01-01','3']]);
        return {activated,trail:row.children[2]===extra,states,table:[table.querySelectorAll('th[scope=col]').length,table.querySelectorAll('th[scope=row]').length,table.querySelector('td')?.textContent]};
      });
      assert.deepEqual(common,{activated:4,trail:true,states:[['pending','false',1],['done','true',1],['failed','false',1]],table:[2,1,'3']});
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
        await cutData.writeEvent('food-log',day,{time:'08:00',description:'UI test',amount:0,trashFood:true});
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
          const row=document.querySelector('.daily-plan-row'),toggle=row.querySelector('.ui-completion'),previous=row.dataset.done,pressed=toggle.getAttribute('aria-pressed');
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
          const aligned=boxes.every(box=>box.x===boxes[0].x&&box.width===boxes[0].width)&&rows.every(row=>css(row.querySelector('.ui-sort-handle')).position==='static'&&css(row.querySelector('.ui-completion')).boxShadow.includes('inset')&&css(row.querySelector('.ui-completion')).width==='20px');
          const adds=[...document.querySelectorAll('.ui-add-task')],sizes=adds.map(el=>el.getBoundingClientRect());
          const buttons=adds.length===2&&sizes.every(r=>r.width===sizes[0].width&&r.height===sizes[0].height)&&adds.every(el=>css(el).backgroundImage.includes('linear-gradient')&&css(el).color===white);
          const totals=[...document.querySelectorAll('.ui-quick-record-total')].map(el=>el.textContent);
          const dividerHandles=[...document.querySelectorAll('.cut-divider .ui-sort-handle')];const flatHandles=dividerHandles.length>0&&dividerHandles.every(el=>css(el).backgroundColor==='rgba(0, 0, 0, 0)'&&css(el).boxShadow==='none');
          return {rail,empty,completed,conditions,aligned,buttons,flatHandles,totals:totals.some(s=>s.includes('68.00'))&&totals.includes('1 reg')};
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
      const changedOrder=await page.evaluate(()=>Boolean(document.querySelector('[data-hook="pick"]').compareDocumentPosition(document.querySelector('[data-hook="save"]'))&Node.DOCUMENT_POSITION_FOLLOWING));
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
  await page.goto(origin+'#/display');
  const realms=page.getByRole('switch',{name:'Reinos',exact:true});await realms.waitFor();
  const initialRealms=await realms.isChecked();await realms.click();assert.equal(await page.evaluate(()=>displayPreferences.read().realms),!initialRealms);await realms.click();
  const objectives=page.getByRole('switch',{name:'Objectives',exact:true});await objectives.waitFor();const initialVisible=await objectives.isChecked();await objectives.click();assert.equal(await page.evaluate(()=>displayPreferences.visible('objectives')),!initialVisible);await objectives.click();
  await page.goto(origin+'#/ayuda');const helpSearch=page.getByPlaceholder('Buscar en la ayuda');await helpSearch.fill('zzzzzzzzzz');await page.getByText('Sin coincidencias.',{exact:false}).waitFor();await helpSearch.fill('');await page.locator('.help-groups .ui-nav-row').first().click();await page.locator('.help-article').waitFor();await page.locator('.help-content nav[aria-label="Temas relacionados"] .ui-nav-row').first().click();await page.locator('.help-article').waitFor();
  console.log('Display: preferencias reversibles; Help: búsqueda, lectura y temas relacionados.');
  await page.goto(origin+'#/lists/manage');await page.waitForSelector('.lists-header');
  const listId=await page.evaluate(async()=>{const list=await listEngine.saveList({name:'Synthetic list',icon:'ListChecks',mode:'record',showDate:true});await listEngine.saveEntry(list.id,{title:'First entry',body:'Synthetic note'});return list.id;});
  await page.goto(origin+'#/lists/'+listId);await page.waitForSelector('.lists-entry');
  const first=page.locator('.lists-entry').first();
  await first.locator('.ui-completion').click();await page.waitForSelector('.lists-entry[data-done="true"]');
  assert.equal(await page.evaluate(async id=>(await listEngine.entries(id))[0].done,listId),true);
  await first.locator('.ui-completion').click();await page.waitForSelector('.lists-entry[data-done="false"]');
  await page.getByRole('textbox',{name:'Nueva entrada'}).fill('Second entry');
  await page.locator('.lists-composer button[type=submit]').click();await page.waitForFunction(()=>document.querySelectorAll('.lists-entry').length===2);
  await page.getByRole('button',{name:'Eliminar entrada Second entry'}).click();
  await page.getByRole('button',{name:'Deshacer',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('.lists-entry').length===2);
  const entryId=await page.evaluate(async id=>{const entry=(await listEngine.entries(id)).find(r=>r.title==='Second entry');await listEngine.archive('listEntry',entry.id,false);return entry.id;},listId);
  await page.reload();await page.locator('.lists-legacy-entries summary').click();assert(await page.locator('[data-entry-id="'+entryId+'"] .ui-completion').isDisabled());
  console.log('Lists: agregar, marcar, desmarcar, deshacer y consultar archivo.');
  await page.goto(origin+'#/huawei/steps');await page.waitForSelector('.health-filters .ui-picker');
  await page.locator('.health-filters .ui-picker').click();await page.getByRole('button',{name:'7 días',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('.ui-data-table tbody tr').length===7);
  await page.getByRole('button',{name:'Registrar',exact:true}).click();await page.waitForSelector('dialog[open] input[type=number]');await page.keyboard.press('Escape');
  console.log('Huawei: filtros, tabla y registro.');
  await page.goto(origin+'#/sleep-log');await page.waitForSelector('.sleep-results .ui-reading-copy');
  await page.evaluate(async()=>{const day=cutData.today(),header=sleepData.fields.map(([,label])=>label).join(',');await sleepData.apply(header+'\n'+[day,'23:00','07:00',445,82,2,20,55,25,80,90].join(','));});
  await page.reload();await page.waitForSelector('.sleep-results .ui-nav-row');
  await page.locator('.sleep-results .ui-nav-row').click();await page.waitForSelector('dialog[open] .sleep-detail');assert.equal(await page.locator('dialog[open] .sleep-detail dt').count(),11);await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Estadísticas',exact:true}).click();await page.waitForSelector('.sleep-chart');assert.equal(await page.locator('.sleep-chart').count(),6);assert.equal(await page.locator('.sleep-chart').first().locator('.sleep-chart-day').count(),14);
  await page.locator('.sleep-chart').first().locator('.sleep-chart-day').last().click();await page.waitForSelector('dialog[open] .sleep-detail');await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Tabla',exact:true}).click();await page.waitForSelector('.sleep-results .ui-data-table tbody tr');
  assert.equal(await page.locator('.sleep-results .ui-data-table tbody tr').count(),1);
  console.log('Sleep: registro sintetico, detalle, graficas, tabla.');
  await page.goto(origin+'#/journal');await page.waitForSelector('.journal-summary');
  await page.locator('.journal-summary>summary').click();assert(await page.locator('.journal-summary').evaluate(el=>el.open));
  await page.locator('.journal-metric').first().locator('summary').click();assert(await page.locator('.journal-metric-items li').first().isVisible());
  await page.locator('.journal-header').getByRole('button',{name:'Añadir entrada'}).click();await page.waitForSelector('dialog[open]');
  await page.getByRole('textbox',{name:'Texto'}).fill('Synthetic journal entry');
  await page.getByRole('button',{name:'Guardar entrada'}).click();await page.locator('.journal-entry').filter({hasText:'Synthetic journal entry'}).waitFor();
  await page.locator('.journal-entry').filter({hasText:'Synthetic journal entry'}).getByRole('button').click();await page.waitForSelector('dialog[open]');
  await page.getByRole('textbox',{name:'Texto'}).fill('Updated synthetic entry');await page.getByRole('button',{name:'Guardar entrada'}).click();await page.locator('.journal-entry').filter({hasText:'Updated synthetic entry'}).waitFor();
  await page.getByRole('button',{name:'Día anterior'}).click();await page.waitForFunction(()=>!document.querySelector('.journal-entry')?.textContent.includes('Updated synthetic entry'));
  console.log('Journal: resumen, alta y edicion de entradas, navegacion diaria.');
  await page.goto(origin+'#/board/R01/01?tab=notas');await page.waitForSelector('.category-panel .category-list',{state:'attached'});
  await page.getByRole('button',{name:'Nueva nota',exact:true}).click();await page.getByRole('textbox',{name:'Título'}).fill('Synthetic category note');
  await page.getByRole('textbox',{name:'Contenido',exact:true}).fill('Editable note');await page.getByRole('button',{name:'Guardar',exact:true}).click();await page.locator('.category-list li').filter({hasText:'Synthetic category note'}).waitFor();
  await page.locator('.category-list li').filter({hasText:'Synthetic category note'}).getByRole('button',{name:'Editar',exact:true}).click();await page.getByRole('textbox',{name:'Contenido',exact:true}).fill('Updated note');await page.getByRole('button',{name:'Guardar',exact:true}).click();await page.locator('.category-list li').filter({hasText:'Updated note'}).waitFor();
  await page.evaluate(async()=>{const branch=await developmentData.saveBranch({categoryId:'01',name:'Synthetic branch',description:''});await developmentData.saveNode({categoryId:'01',branchId:branch.id,type:'future',ref:null,title:'Synthetic node',note:'Future direction',links:[]});await taskRecords.save(cutData.today(),{id:'refactor-strategic-test',name:'Synthetic strategic task',description:'',categoryId:'01',scope:'strategic',rewards:[]});});
  await page.goto(origin+'#/board/R01/01?tab=tareas');const strategic=page.locator('.strategic-task[data-sort-id="refactor-strategic-test"]');await strategic.waitFor();await strategic.locator('.ui-completion').click();
  await page.waitForSelector('.strategic-task[data-sort-id="refactor-strategic-test"][data-done=true]',{state:'attached'});
  const activeTask=await page.evaluate(async()=> (await cutData.store.readAll()).find(r=>r.kind==='cutTask'&&r.id==='refactor-strategic-test').done);assert.equal(activeTask,true);
  await page.goto(origin+'#/board/R01/01?tab=overview');await page.locator('.dev-tree-root').waitFor();await page.locator('.dev-tree-branch button').filter({hasText:'Synthetic node'}).click();await page.waitForSelector('dialog[open] .dev-tree-root');
  await page.locator('dialog[open] .dev-tree-branch button').filter({hasText:'Synthetic node'}).click();await page.locator('dialog[open] .dev-tree-selection').filter({hasText:'Future direction'}).waitFor();
  await page.getByRole('button',{name:'Administrar árbol'}).click();await page.locator('dialog[open] .cut-manager-row').filter({hasText:'Synthetic node'}).waitFor();await page.keyboard.press('Escape');
  await page.goto(origin+'#/board/R01/01?tab=progreso');await page.waitForSelector('.category-calendar');await page.getByRole('button',{name:'Mes anterior'}).click();await page.waitForSelector('.category-calendar');
  assert.equal(await page.locator('.category-error').count(),0);
  console.log('Categorias: notas, tarea estrategica, mapa y administrador de desarrollo, calendario.');
  // Synthetic Challenge fixtures: never send Donna requests to external services.
  await page.evaluate(async()=>{
    const D=challengeData,now=new Date().toISOString(),request={...D.draft('discovery'),id:'synthetic-challenge-request',purpose:'Synthetic request',state:'error',transportError:true};
    request.key=D.requestKey(request.id);
    const common={kind:'challenge',state:'running',day:null,createdAt:now,startedAt:now,proactive:false,categories:['01'],minutes:5,steps:['First synthetic step','Second synthetic step'],suggestions:[{categoryId:'01',points:2}],revealed:0,rewards:[{id:'synthetic-challenge-prize',categoryId:'01',points:2,penalty:0,normal:false,gold:0}],...Object.fromEntries(Object.keys(D.texts).map(k=>[k,'']))};
    const discovery={...common,id:'synthetic-mystery',key:D.challengeKey('synthetic-mystery'),family:'discovery',modeId:'mystery',title:'Synthetic mystery',purpose:'Practice',description:'Synthetic hidden experience',success:'Complete the test',requirements:'Five minutes',requestId:request.id};
    const ignition={...common,id:'synthetic-ignition',key:D.challengeKey('synthetic-ignition'),family:'ignition',modeId:'clock',title:'Synthetic ignition',description:'Synthetic timer',success:'Finish test',start:'Start test',startCriterion:'Timer on',steps:[],rewards:[]};
    for(const row of [request,discovery,ignition])D.validate(row);
    await D.change(()=>({put:[request,discovery,ignition]}));
  });
  await page.goto(origin+'#/challenges/discovery');
  await page.locator('.challenge-queue-row').filter({hasText:'Synthetic request'}).waitFor();
  assert(await page.locator('.challenge-queue-row').filter({hasText:'Synthetic request'}).getByRole('button',{name:'Reintentar'}).isVisible());
  await page.getByRole('button',{name:'Abrir Synthetic mystery'}).click();
  await page.locator('.challenge-detail h2').filter({hasText:'Synthetic mystery'}).waitFor();
  assert.equal(await page.locator('.challenge-detail ol li').count(),0);
  await page.getByRole('button',{name:'Revelar siguiente paso'}).click();
  await page.locator('.challenge-detail ol li').filter({hasText:'First synthetic step'}).waitFor();
  assert.equal(await page.locator('.challenge-detail ol li').count(),1);
  await page.getByRole('button',{name:'Completar',exact:true}).click();
  await page.getByRole('button',{name:'Deshacer',exact:true}).waitFor();
  assert.equal(await page.evaluate(async()=> (await cutData.store.get(challengeData.challengeKey('synthetic-mystery'))).state),'completed');
  await page.getByRole('button',{name:'Deshacer',exact:true}).click();
  await page.getByRole('button',{name:'Completar',exact:true}).waitFor();
  assert.equal(await page.evaluate(async()=> (await cutData.store.get(challengeData.challengeKey('synthetic-mystery'))).state),'running');
  await page.goto(origin+'#/challenges/item/synthetic-ignition');
  await page.getByRole('button',{name:'Iniciar temporizador'}).click();
  await page.locator('.challenge-timer').waitFor();
  await page.getByRole('button',{name:'Cancelar temporizador'}).click();
  await page.getByRole('button',{name:'Iniciar temporizador'}).waitFor();
  await page.getByRole('button',{name:'Conseguí empezar',exact:true}).click();
  await page.waitForFunction(async()=> (await cutData.store.get(challengeData.challengeKey('synthetic-ignition'))).outcome==='started');
  console.log('Challenges: tarjetas, solicitudes, revelado, completar/deshacer y temporizador.');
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
  await checkFinalMigrated(page,origin);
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
  }
} finally { await browser.close(); }
