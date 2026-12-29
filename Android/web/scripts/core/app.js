'use strict';
let catalog;
let renderToken = 0;
let selectedHomeDay = null;
window.currentHomeDay=()=>selectedHomeDay||dayGemRecords.civilDay();
async function selectHomeDay(value) {
  if (!dayGemRecords.validDay(value) || value > dayGemRecords.civilDay()) throw new Error('Elige hoy o una fecha anterior');
  selectedHomeDay = value === dayGemRecords.civilDay() ? null : value;
  if (!dailyModules.isRoute() && !route().realm) await render();
}
const main = document.querySelector('#main');
window.openJournalTask=(day,id)=>{
  if(!dayGemRecords.validDay(day)||day>dayGemRecords.civilDay())return;
  selectedHomeDay=day===dayGemRecords.civilDay()?null:day;
  cutHome.revealTask(id);location.hash='/';
};
const title = document.querySelector('#title');
const back = document.querySelector('#back');
const headings = ['Identity', 'Big Dream', 'Desired State', 'Good Life Standards', 'Transformations'];
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
function route() {
  const [pathname, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const parts = pathname.split('/');
  const realmId = parts[0] === 'board' ? parts[1] : parts[0];
  const categoryId = parts[0] === 'board' ? parts[2] : parts[1];
  const params=new URLSearchParams(query);
  return { board:parts[0]==='board',realm: catalog.realms.find(r => r.id === realmId), category: catalog.categories.find(c => c.id === categoryId && c.realm === realmId), selectedDay: params.get('day'),categoryTab:params.get('tab') };
}
window.appBack = () => {
  if(window.cutFeedback?.close())return true;
  if(window.cutUI?.close())return true;
  if (window.toolsDrawer?.closeIfOpen()) return true;
  if(window.cutForge?.back())return true;
  if(window.bulletJournal?.back())return true;
  if(window.extraTools?.back())return true;
  if(window.helpCenter?.back())return true;
  if(window.donna?.back())return true;
  if(window.cutHome?.logBack())return true;
  if(window.campaignScreen?.back())return true;
  if(window.challengeScreen?.back())return true;
  if(window.sleepScreen?.back())return true;
  if(window.huaweiScreen?.back())return true;
  if (window.displayScreen?.back()) return true;
  if (window.listScreen?.back()) return true;
  if (window.backupScreen?.back()) return true;
  if(window.cutFeedback?.backSettings())return true;
  if (window.forgeScreen?.back()) return true;
  if (window.dailyModules?.back()) return true;
  if (window.categoryScreen?.closeOrigin()) return true;
  if (window.periodBoard?.closeTooltip()) return true;
  if(window.campaignScreen?.sourceBack())return true;
  const r = route();
  if (r.category) { if(periodBoard.backFromFiche())return true;location.hash = '/board/' + r.realm.id + (dayGemRecords.validDay(r.selectedDay)?'?day='+r.selectedDay:''); return true; }
  if (r.realm||r.board) return periodBoard.back();
  return false;
};
back.onclick = window.appBack;
function dateWindow(now = new Date()) {
  const today = Date.parse(dayGemRecords.civilDay(now));
  return Array.from({ length: 14 }, (_, i) => {
    const date = new Date(today + (i - 13) * 86400000);
    return { iso: date.toISOString().slice(0, 10), date, today: i === 13 };
  });
}
function shortDate(date) { return new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(date); }
async function renderMarker(days) {
  const token = renderToken;
  const date = selectedHomeDay ? new Date(selectedHomeDay+'T00:00:00Z') : days[13].date;
  const model = await scoreEngine.homeModel(date, catalog);
  if(token===renderToken&&days[13].iso!==cutData.today()){await render();return;}
  model.onDateChange = selectHomeDay; model.onChooseDate = dailyModules.chooseDate;
  if (token === renderToken && !route().realm && !dailyModules.isRoute() && !displayScreen.isRoute()) {
    renderHomeRows(main, catalog, model);
    await dailyModules.mountHome(main, catalog, {day:date.toISOString().slice(0,10),onDay:selectHomeDay});
    if(token===renderToken){await cutHome.mountHome(main,{day:date.toISOString().slice(0,10),onDay:selectHomeDay});scoreUI.renderStrip(main,model.balance);await cutFeedback.summarizeClosure();}
  }
}
async function renderBoard(realm, options) {
  await periodBoard.mount(main, catalog, realm, { ...options, openFiche: (category,day) => { location.hash = '/board/' + category.realm + '/' + category.id + (dayGemRecords.validDay(day)?'?day='+day:''); } });
}
// Only inert formatting from Markdown enters the DOM; no scripts, events, URLs or embedded media.
function markdownFragment(markdown) {
  const template = document.createElement('template'); template.innerHTML = marked.parse(markdown, { gfm: true });
  const allowed = new Set(['H1','H2','H3','H4','H5','H6','P','UL','OL','LI','STRONG','EM','DEL','U','BLOCKQUOTE','BR','HR','CODE','PRE','TABLE','THEAD','TBODY','TR','TH','TD','A']);
  for (const node of [...template.content.querySelectorAll('*')].reverse()) {
    if (!allowed.has(node.tagName)) { node.replaceWith(document.createTextNode(node.textContent || '')); continue; }
    const start = node.tagName === 'OL' ? node.getAttribute('start') : null;
    for (const attribute of [...node.attributes]) node.removeAttribute(attribute.name);
    if (start && /^\d+$/.test(start)) node.setAttribute('start', start);
  }
  return template.content;
}
async function render() {
  const token = ++renderToken;
  const finish = () => { if (token === renderToken) { forgeScreen.restoreOrigin(); backupScreen.restoreOrigin(); listScreen.restoreOrigin(); displayScreen.restoreOrigin(); cutHome.restoreLogOrigin(); } };
  const startedDay=cutData.today();
  await scoreEngine.ensure(catalog);
  if(token!==renderToken)return;
  if(startedDay!==cutData.today()){await render();return;}
  const r = route();
  const previousScreen = document.body.dataset.screen;
  periodBoard.rememberPosition(); periodBoard.closeTooltip(false);
  main.replaceChildren(); window.scrollTo(0, 0);
  back.hidden = !r.realm;
  document.documentElement.style.setProperty('--realm-current', r.realm ? r.realm.color : 'var(--color-accent)');
  const days = dateWindow(); document.body.dataset.today = days[13].iso;
  document.body.dataset.screen = r.category ? 'ficha' : r.realm||r.board ? 'tablero' : 'marcador';
  title.textContent = r.category ? r.category.name : r.realm ? r.realm.name : 'Gemas de hoy';
  document.querySelector('#eyebrow').textContent = r.category ? r.realm.name : r.realm ? 'TABLERO · 14 DÍAS' : shortDate(days[13].date).toLocaleUpperCase('es-MX');
  if(helpCenter.isRoute()){document.body.dataset.screen='documentation';helpCenter.mount(main);return;}
  if(donna.isRoute()){document.body.dataset.screen='donna';donna.mount(main,{preserveSelection:previousScreen==='tracker-log'});cutHome.restoreLogOrigin();return;}
  if(cutHome.isLogRoute()){document.body.dataset.screen='tracker-log';await cutHome.mountLog(main);return;}
  if(campaignScreen.isRoute()){document.body.dataset.screen='campaigns';await campaignScreen.mount(main);return;}
  if(challengeScreen.isRoute()){document.body.dataset.screen='challenges';challengeScreen.mount(main);return;}
  if(huaweiScreen.isRoute()){document.body.dataset.screen='huawei';await huaweiScreen.mount(main);return;}
  if(sleepScreen.isRoute()){document.body.dataset.screen='sleep';await sleepScreen.mount(main);return;}
  if(displayScreen.isRoute()){document.body.dataset.screen='display';await displayScreen.mount(main);return;}
  if(extraTools.isRoute()){document.body.dataset.screen='tool';await extraTools.mount(main);return;}
  if(bulletJournal.isRoute()){document.body.dataset.screen='journal';await bulletJournal.mount(main);return;}
  if (listScreen.isRoute()) {document.body.dataset.screen='lists';try{await listScreen.mount(main);finish();}catch(e){viewTemplates.place(main, "app-render-content-append", "append", viewTemplates.node("app-render-error", { text: e.message }));}return;}
  if (backupScreen.isRoute()) { document.body.dataset.screen='backup'; backupScreen.mount(main,catalog); return; }
  if(cutFeedback.isSettings()){document.body.dataset.screen='settings';cutFeedback.mountSettings(main);return;}
  if(cutForge.isRoute()){document.body.dataset.screen='forge';await cutForge.mount(main);return;}
  if (forgeScreen.isRoute()) {
    document.body.dataset.screen = 'forge'; forgeScreen.mount(main); return;
  }
  if (dailyModules.isRoute()) {
    document.body.dataset.screen = 'daily';
    await dailyModules.mountPage(main, catalog, {day:selectedHomeDay || days[13].iso,onDay:selectHomeDay}); finish(); return;
  }
  if (!r.realm&&!r.board) {
    await renderMarker(days); finish(); return;
  }
  if (!r.category) {
    await renderBoard(r.realm, { selectedDay: r.selectedDay, fromHome: previousScreen === 'marcador' || !previousScreen }); finish(); return;
  }
  const loading = viewTemplates.node("app-render-loading");  viewTemplates.place(main, "app-render-content-append-2", "append", loading);
  try {
    const response = await fetch('fichas/' + encodeURIComponent(r.category.file));
    if (!response.ok) throw new Error('No se pudo abrir');
    const markdown = await response.text();
    let documentation;
    if (r.category.documentation) {
      const extra = await fetch('fichas/' + encodeURIComponent(r.category.documentation));
      if (!extra.ok) throw new Error('Documentación no disponible');
      documentation = await extra.json();
      if (documentation.categoryId !== r.category.id) throw new Error('Documentación de otra categoría');
    }
    if (token !== renderToken) return;
    await categoryScreen.mount(main, catalog, r.category, r.realm, {
      markdown, documentation, markdownFragment, initialTab:r.categoryTab,selectedDay:dayGemRecords.validDay(r.selectedDay)?r.selectedDay:selectedHomeDay||days[13].iso,
      openCategory: (category,tab) => {const day=dayGemRecords.validDay(r.selectedDay)?r.selectedDay:selectedHomeDay||days[13].iso;location.hash='/board/'+category.realm+'/'+category.id+'?'+new URLSearchParams({day,tab});}
    });
    finish();
  } catch (_) {
    if (token !== renderToken) return;
    const box = viewTemplates.node("app-render-box"); 
    viewTemplates.place(box, "app-render-box-append", "append", viewTemplates.node("app-render-p"));
    const retry = viewTemplates.node("app-render-retry"); retry.onclick = render; viewTemplates.place(box, "app-render-box-append-2", "append", retry); viewTemplates.place(main, "app-render-content-replace-children", "replaceChildren", box);
  }
}
window.addEventListener('hashchange', render);
window.addEventListener('gamify-records-changed', () => { if (!catalog || route().category || dailyModules.isRoute() || forgeScreen.isRoute() || backupScreen.isRoute() || cutForge.isRoute() || listScreen.isRoute() || bulletJournal.isRoute() || extraTools.isRoute() || challengeScreen.isRoute() || campaignScreen.isRoute()) return; if (route().realm||route().board) periodBoard.refresh(); else render(); });
let rollingDay=false;
async function refreshDay(){
  if(!catalog||document.hidden||rollingDay)return;
  const today=cutData.today();
  if(document.body.dataset.today===today)return;
  rollingDay=true;
  try{
    await scoreEngine.reconcile();
    if(document.querySelector('dialog[open], .ui-block-form'))return;
    const screen=document.body.dataset.screen;
    if(['marcador','tablero','journal','tool','daily','ficha'].includes(screen)){
      const y=window.scrollY;
      await render();
      if(screen==='ficha'&&document.body.dataset.screen==='ficha')window.scrollTo(0,y);
    }
    else document.body.dataset.today=today;
  }catch(error){console.error(error);}
  finally{rollingDay=false;}
}
window.addEventListener('focus', refreshDay);
document.addEventListener('visibilitychange', refreshDay);
setInterval(refreshDay, 1000);
fetch('catalog.json').then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(async data => { await viewTemplates.load();toolsDrawer.init();catalog = data;await scoreEngine.ensure(catalog);dayGemRecords.connect(scoreEngine.gemRecords,{notify:false});await render();donna.start(); }).catch(error => { console.error(error);main.textContent='No se pudo abrir la app. Revisa los archivos HTML y vuelve a abrirla.'; });

window.addEventListener('gamify-data-restored',()=>{if(catalog&&!backupScreen.isRoute())render();});

window.addEventListener('gamify-daily-changed',event=>{
  scoreUI.refreshHome();periodBoard.refreshVisible();
  if(event.detail?.kind==='configuration'&&displayScreen.isRoute())displayScreen.mount(main);
});

