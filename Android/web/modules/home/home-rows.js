'use strict';

// Presentation only. Unknown values stay null; this module does not award or store progress.
window.neutralHomeRows = date => ({ date, totalScore: null, dailyScore: null, notifications: null, normal: null, gold: null, realmEarned: null });
// Render exclusively the selected day’s canonical category balance.
window.paintHomeGemPoint=(point,category,model)=>{
  const result=model.balance?.categories?.[category.id];
  const normal=Boolean(result?.normal),gold=result?.gold||0;
  const net=Number.isFinite(result?.net)?result.net:null;
  point.dataset.state=normal?(gold?"both":"earned"):gold?"gold":"unrecorded";
  const meter=viewTemplates.hook(point,"meter"),label=viewTemplates.hook(point,"value");
  const text=scoreUI.formatAmount(net);label.textContent=text;
  // Cap the drawing, never the actual numeric score. Negative scores have no fill.
  meter.style.setProperty("--category-progress",((net===null?0:Math.max(0,Math.min(5,net)))/5*100)+"%");
  label.style.setProperty("--score-label-scale",String(Math.min(1,2.5/text.length)));
  const sprite=scoreEngine.catalog().sprites[category.id],image=viewTemplates.hook(point,"sprite");
  const file=normal?sprite.on:sprite.off;
  if(image.getAttribute("src")!==file)image.src=file;
  point.querySelector(".hud-sprite-normal").toggleAttribute("hidden",!normal);
  point.querySelector(".hud-sprite-gold").toggleAttribute("hidden",!gold);
  const gems=[normal?"gema normal":null,gold?gold+" "+(gold===1?"gema dorada":"gemas doradas"):null].filter(Boolean);
  const description=category.name+": neto "+text+"; "+(gems.join(", ")||"sin gemas");
  point.setAttribute("aria-label",description);point.title=description;
};
// Structure in view-home-hud.html; this module only connects data and actions.
window.renderHomeRows = (host, catalog, model) => {
  if (!window.lucide || typeof lucide.createElement !== 'function') throw new Error('Lucide local no está disponible');
  const {clone,hook}=viewTemplates;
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
  catalog.realms.forEach(realm=>{
    const categories=catalog.categories.filter(c=>c.realm===realm.id);
    const button=clone('home-realm');button.dataset.realm=realm.id;
    button.setAttribute('aria-label',realm.name+' · Abrir tablero');button.title=realm.name;
    button.style.setProperty('--sprite-count',categories.length);
    for(const c of categories){
      const point=clone('home-sprite');point.dataset.todaySlot=c.id;
      for(const type of ['normal','gold']){const gem=icon('Gem','hud-sprite-'+type);gem.setAttribute('hidden','');hook(point,type+'-gem').replaceWith(gem);}
      paintHomeGemPoint(point,c,model);button.append(point);
    }
    button.onclick=()=>periodBoard.open(realm.id,model.date.toISOString().slice(0,10));marker.append(button);
  });
  const messages=hook(shell,'messages');
  const visibility=displayPreferences.read();marker.hidden=!visibility.realms;messages.hidden=!visibility.messages;
  host.append(shell);scoreUI.paintBar(bar,model.balance);homeMessages.mount(messages);
};
