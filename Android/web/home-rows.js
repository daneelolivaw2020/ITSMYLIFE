'use strict';

// Presentation only. Unknown values stay null; this module does not award or store progress.
window.neutralHomeRows = date => ({ date, totalScore: null, dailyScore: null, notifications: null, normal: null, gold: null, realmEarned: null });
window.paintHomeGemPoint=(point,category,model)=>{
  const normal=model.earnedCategoryIds?.includes(category.id)??false;
  const gold=model.balance?.categories?.[category.id]?.gold||0;
  point.dataset.state=normal?(gold?'both':'earned'):gold?'gold':'unrecorded';
  const sprite=scoreEngine.catalog().sprites[category.id];
  const file=normal?sprite.on:sprite.off;
  if(point.firstElementChild.getAttribute('src')!==file)point.firstElementChild.src=file;
  point.querySelector('.hud-sprite-gold').toggleAttribute('hidden',!gold);
  const gems=[normal?'gema normal':null,gold?gold+' '+(gold===1?'gema dorada':'gemas doradas'):null].filter(Boolean);
  point.setAttribute('aria-label',category.name+': '+(gems.join(', ')||'sin registro'));
};
// Structure in view-home-hud.html; this module only connects data and actions.
let homeHudTemplates;
window.loadHomeHudTemplate = async () => {
  const response = await fetch('view-home-hud.html');
  if (!response.ok) throw new Error('No se pudo cargar view-home-hud.html');
  const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
  const templates = new Map();
  for (const id of ['home-hud', 'home-realm', 'home-sprite']) {
    const template = doc.getElementById(id);
    if (template?.tagName !== 'TEMPLATE' || template.content.children.length !== 1) throw new Error('Plantilla HTML inválida: ' + id);
    templates.set(id, template);
  }
  homeHudTemplates = templates;
};
window.renderHomeRows = (host, catalog, model) => {
  if (!window.lucide || typeof lucide.createElement !== 'function') throw new Error('Lucide local no está disponible');
  const clone = id => document.importNode(homeHudTemplates.get(id).content.firstElementChild, true);
  const hook = (root, name) => {
    const node = root.querySelector(`[data-hook="${name}"]`);
    if (!node) throw new Error('Falta data-hook en view-home-hud.html: ' + name);
    return node;
  };
  const icon = (name, className = '') => {
    if (!Array.isArray(lucide[name])) throw new Error('Icono Lucide no disponible: ' + name);
    return lucide.createElement(lucide[name], { class: className, 'aria-hidden': 'true', focusable: 'false' });
  };
  const shell = clone('home-hud');shell.dataset.day=model.date.toISOString().slice(0,10);
  const unread=window.donna.readCount();
  const donna=hook(shell,'donna');donna.onclick=window.donna.open;
  donna.setAttribute('aria-label',unread?'Donna · '+unread+' sin leer':'Donna');
  const portrait=hook(shell,'portrait'),avatar=hook(shell,'avatar');
  avatar.onerror=()=>{avatar.hidden=true;portrait.classList.add('avatar-missing');};
  const badge=hook(shell,'badge');badge.textContent=String(unread);badge.hidden=!unread;
  hook(shell,'total-value').textContent=scoreUI.formatAmount(model.totalScore);
  const bar=hook(shell,'score-bar');
  hook(shell,'day-score').textContent=scoreUI.formatBalance(model.dailyScore);
  const months=['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'],date=hook(shell,'date');date.textContent=String(model.date.getUTCDate()).padStart(2,'0')+'/'+months[model.date.getUTCMonth()];date.onclick=()=>model.onChooseDate?.();
  const projected=hook(shell,'projected');scoreUI.paintProjection(projected,model.projected);
  const menu=hook(shell,'menu');hook(menu,'menu-icon').replaceWith(icon('Menu'));menu.onclick=()=>toolsDrawer.open(menu);
  const marker=hook(shell,'marker');
  const realmLabels={R01:'BODY',R02:'ORDER',R03:'EXPANSION',R04:'INNER',R05:'POWER'};
  const realmGlyphs={R01:'Activity',R02:'ListChecks',R03:'Sparkles',R04:'Eye',R05:'Crown'};
  catalog.realms.forEach(realm=>{
    const categories=catalog.categories.filter(c=>c.realm===realm.id);
    const button=clone('home-realm');button.dataset.realm=realm.id;
    button.setAttribute('aria-label',realm.name+' · Abrir tablero');button.title=realm.name;
    button.style.setProperty('--realm-fill',realm.color);
    button.style.setProperty('--sprite-count',categories.length);
    hook(button,'realm-icon').replaceWith(icon(realmGlyphs[realm.id]));
    hook(button,'realm-label').textContent=realmLabels[realm.id]||realm.name;
    for(const c of categories){
      const point=clone('home-sprite');point.dataset.todaySlot=c.id;
      const gem=icon('Gem','hud-sprite-gold');gem.setAttribute('hidden','');hook(point,'sprite-gem').replaceWith(gem);
      paintHomeGemPoint(point,c,model);button.append(point);
    }
    button.onclick=()=>periodBoard.open(realm.id,model.date.toISOString().slice(0,10));marker.append(button);
  });
  const messages=hook(shell,'messages');
  const visibility=displayPreferences.read();marker.hidden=!visibility.realms;messages.hidden=!visibility.messages;
  host.append(shell);scoreUI.paintBar(bar,model.balance);homeMessages.mount(messages);
};
