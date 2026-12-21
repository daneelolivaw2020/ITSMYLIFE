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
window.renderHomeRows = (host, catalog, model) => {
  if (!window.lucide || typeof lucide.createElement !== 'function') throw new Error('Lucide local no está disponible');
  const element = (tag, className, text) => { const n = document.createElement(tag); n.className = className; if (text !== undefined) n.textContent = text; return n; };
  const icon = (name, className = '') => {
    if (!Array.isArray(lucide[name])) throw new Error('Icono Lucide no disponible: ' + name);
    return lucide.createElement(lucide[name], { class: className, 'aria-hidden': 'true', focusable: 'false' });
  };
  const value = n => n === null || n === undefined ? '—' : String(n);
  const pending = (name, glyph, className) => {
    const b = element('button', className); b.type = 'button'; b.disabled = true;
    b.setAttribute('aria-label', name + ' · pendiente'); b.title = name + ' · pendiente'; b.append(icon(glyph)); return b;
  };
  const shell = element('section', 'home-rows'); shell.setAttribute('aria-label', 'Resumen diario');shell.dataset.day=model.date.toISOString().slice(0,10);
  const controls=element('div','hud-controls');
  const unread=window.donna.readCount();
  const donna=element('button','hud-donna');donna.type='button';donna.onclick=window.donna.open;
  donna.setAttribute('aria-label',unread?'Donna · '+unread+' sin leer':'Donna');
  const portrait=element('span','hud-portrait'),avatar=element('img','hud-avatar');
  avatar.src='icons/BKL.jpg';avatar.alt='';avatar.onerror=()=>{avatar.hidden=true;portrait.classList.add('avatar-missing');};
  const badge=element('span','hud-badge',String(unread));badge.hidden=!unread;
  badge.setAttribute('aria-hidden','true');portrait.append(avatar,badge);donna.append(portrait);
  const total=element('div','hud-total-score');total.setAttribute('aria-label','Total Score global');total.append(element('span','hud-score-label','SCORE'),element('strong','hud-total-value',scoreUI.formatAmount(model.totalScore)));
  const bar=element('button','hud-score-bar');bar.type='button';
  const net=element('div','hud-net-cell'),netValue=element('strong','hud-day-score',scoreUI.formatBalance(model.dailyScore));net.setAttribute('aria-label','Balance diario');net.append(netValue);
  const months=['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'],date=element('button','hud-date-button hud-date',String(model.date.getUTCDate()).padStart(2,'0')+'/'+months[model.date.getUTCMonth()]);date.type='button';date.setAttribute('aria-label','Elegir fecha');date.onclick=()=>model.onChooseDate?.();
  const projected=element('output','hud-projected');scoreUI.paintProjection(projected,model.projected);
  const menu=element('button','hud-action');menu.type='button';menu.dataset.toolsTrigger='';menu.setAttribute('aria-label','Menú');menu.setAttribute('aria-haspopup','dialog');menu.setAttribute('aria-controls','tools-drawer');menu.setAttribute('aria-expanded','false');menu.append(icon('Menu'));menu.onclick=()=>toolsDrawer.open(menu);
  const dateAndScore=element('div','hud-date-score');
  dateAndScore.append(date,bar);
  controls.append(donna,total,dateAndScore,net,projected,menu);
  const marker=element('div','hud-marker hud-sprites');marker.setAttribute('aria-label','Personajes de la fecha seleccionada · 27 categorías');
  const realmLabels={R01:'BODY',R02:'ORDER',R03:'EXPANSION',R04:'INNER',R05:'POWER'};
  const realmGlyphs={R01:'Activity',R02:'ListChecks',R03:'Sparkles',R04:'Eye',R05:'Crown'};
  catalog.realms.forEach(realm=>{
    const categories=catalog.categories.filter(c=>c.realm===realm.id);
    const button=element('button','hud-realm');button.type='button';button.dataset.realm=realm.id;
    button.setAttribute('aria-label',realm.name+' · Abrir tablero');button.title=realm.name;
    button.style.setProperty('--realm-fill',realm.color);
    button.style.setProperty('--sprite-count',categories.length);
    const label=element('span','hud-sprite-realm-label');
    label.append(icon(realmGlyphs[realm.id]),element('span','',realmLabels[realm.id]||realm.name));button.append(label);
    for(const c of categories){
      const point=element('span','hud-sprite');point.dataset.todaySlot=c.id;
      const img=element('img','');img.alt='';const gem=icon('Gem','hud-sprite-gold');gem.setAttribute('hidden','');point.append(img,gem);
      paintHomeGemPoint(point,c,model);button.append(point);
    }
    button.onclick=()=>periodBoard.open(realm.id,model.date.toISOString().slice(0,10));marker.append(button);
  });
  const messages=element('section','hud-messages');messages.setAttribute('aria-label','Mensajes locales');
  const visibility=displayPreferences.read();marker.hidden=!visibility.realms;messages.hidden=!visibility.messages;
  shell.append(controls,marker,messages);host.append(shell);scoreUI.paintBar(bar,model.balance);homeMessages.mount(messages);
};
