'use strict';

// A modal navigation layer. Destinations reference canonical screens; no records are created.
window.toolsDrawer = (() => {
  let dialog, closeButton, trigger, previousOverflow;
  function restoreTrigger() {
    document.body.style.overflow = previousOverflow ?? '';
    const opener = trigger?.isConnected ? trigger : document.querySelector('[data-tools-trigger]');
    trigger?.setAttribute('aria-expanded', 'false');
    opener?.setAttribute('aria-expanded', 'false');
    trigger = null;
    opener?.focus({ preventScroll: true });
  }
  function closeIfOpen() {
    if (!dialog?.open) return false;
    dialog.close();
    restoreTrigger();
    return true;
  }
  function ensureDialog() {
    if (dialog) return;
    dialog = document.createElement('dialog');
    dialog.id = 'tools-drawer'; dialog.className = 'tools-drawer';
    dialog.setAttribute('aria-labelledby', 'tools-drawer-title');

    const header = document.createElement('div'); header.className = 'tools-drawer-header';
    const title = document.createElement('h2'); title.id = 'tools-drawer-title'; title.textContent = 'Herramientas';
    closeButton = document.createElement('button'); closeButton.type = 'button'; closeButton.className = 'tools-drawer-close';
    closeButton.setAttribute('aria-label', 'Cerrar herramientas'); closeButton.autofocus = true;
    closeButton.append(lucide.createElement(lucide.X, { 'aria-hidden': 'true', focusable: 'false' }));
    closeButton.onclick = closeIfOpen;
    header.append(title, closeButton);
    const content = document.createElement('div'); content.className = 'tools-drawer-content';
    const empty = document.createElement('p'); empty.id = 'tools-drawer-empty'; empty.textContent = 'Más herramientas por definir.';
    // Future destinations can populate this container after their tools are defined.
    const destinations = document.createElement('nav'); destinations.className = 'tools-drawer-destinations';
    destinations.setAttribute('aria-label', 'Destinos de herramientas'); destinations.hidden = false;
    const forge = document.createElement('a'); forge.href = '#/forge'; forge.setAttribute('aria-label', 'The Forge');
    forge.append(lucide.createElement(Array.isArray(lucide.Anvil) ? lucide.Anvil : lucide.Hammer, { 'aria-hidden': 'true', focusable: 'false' }), document.createTextNode('The Forge'));
    forge.onclick = event => { event.preventDefault(); forgeScreen.open(); };
    destinations.prepend(forge);
    const home=document.createElement('a');home.href='#/';home.append(lucide.createElement(lucide.House,{'aria-hidden':'true'}),document.createTextNode('Inicio'));
    home.onclick=()=>closeIfOpen();destinations.prepend(home);
    const useLists=document.createElement('a');useLists.href='#/lists';useLists.setAttribute('aria-label','Listas');useLists.append(lucide.createElement(lucide.ListChecks,{'aria-hidden':'true'}),document.createTextNode('Listas'));useLists.onclick=event=>{event.preventDefault();listScreen.open();};destinations.append(useLists);
    const journal=document.createElement('a');
    journal.href='#/journal';
    journal.append(lucide.createElement(lucide.BookOpen,{'aria-hidden':'true'}),document.createTextNode('Bullet Journal'));
    journal.onclick=e=>{e.preventDefault();closeIfOpen();bulletJournal.open();};destinations.append(journal);
    for(const [id,name,icon] of [['gem-hunting','Gem Hunting','Gem'],['backlog','Backlog','Inbox']]){
      const item=document.createElement('a');item.href='#/'+id;
      item.append(lucide.createElement(lucide[icon],{'aria-hidden':'true'}),document.createTextNode(name));
      item.onclick=e=>{e.preventDefault();closeIfOpen();extraTools.open(id);};destinations.append(item);
    }
    function control(label,glyph,open,href){
      const item=document.createElement(href?'a':'button');if(href)item.href=href;else item.type='button';
      item.onclick=event=>{event.preventDefault();closeIfOpen();open();};
      item.append(lucide.createElement(lucide[glyph],{'aria-hidden':'true'}),document.createTextNode(label));
      return item;
    }
    destinations.append(control('Display','Eye',()=>displayScreen.open(),'#/display'));
    destinations.append(control('Campaigns','Map',()=>campaignScreen.open(),'#/campaigns'),control('Challenges','Flag',()=>challengeScreen.open(),'#/challenges'),
      control('Gem Board','Gem',()=>periodBoard.open(),'#/board'));
    const footer=document.createElement('nav');footer.className='tools-drawer-footer';
    footer.setAttribute('aria-label','Accesos rápidos');
    function link(label,glyph,open,href){
      const item=control(label,glyph,open,href);
      item.lastChild.remove();item.setAttribute('aria-label',label);item.title=label;footer.append(item);
    }
    link('Huawei','Activity',()=>huaweiScreen.open(),'#/huawei');
    for(const [id,label,glyph] of [['expenses','Expenses','CircleDollarSign'],['food-log','Food Log','Utensils']]){
      link(label,glyph,()=>cutHome.trackerLog(id,window.currentHomeDay()).catch(error=>cutUI.showError(document.querySelector('main'),error)));
    }
    const spacer=document.createElement('span');spacer.className='tools-drawer-spacer';spacer.setAttribute('aria-hidden','true');footer.append(spacer);
    link('Documentación','BookOpen',()=>helpCenter.open(),'#/ayuda');
    link('Settings','Settings',()=>cutFeedback.openSettings(),'#/settings');
    const review=document.createElement('a');review.href='#/journal';
    review.append(lucide.createElement(lucide.Calendar,{'aria-hidden':'true'}),document.createTextNode('Revisión de ayer'));
    review.onclick=e=>{e.preventDefault();closeIfOpen();bulletJournal.open(cutData.shift(cutData.today(),-1),true);};
    destinations.append(review);
    const version=document.createElement('small');version.className='tools-drawer-version';
    version.textContent='ITSMYLIFE';
    fetch('build-info.json').then(r=>r.ok?r.json():null).then(info=>{if(info)version.textContent='v'+info.version+' · '+info.date;}).catch(()=>{});
    content.append(destinations); dialog.append(header, content,version,footer);
    dialog.addEventListener('cancel', event => { event.preventDefault(); closeIfOpen(); });
    dialog.addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      const items = [...dialog.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')].filter(node => node.getClientRects().length > 0);
      const first = items[0], last = items.at(-1), active = document.activeElement;
      if (!first) { event.preventDefault(); return; }
      if (event.shiftKey && (active === first || !dialog.contains(active))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (active === last || !dialog.contains(active))) { event.preventDefault(); first.focus(); }
    });
    dialog.addEventListener('click', event => {
      const rect = dialog.getBoundingClientRect();
      if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) closeIfOpen();
    });
    document.body.append(dialog);
  }
  function open(opener) {
    ensureDialog();
    if (dialog.open) return;
    trigger = opener; previousOverflow = document.body.style.overflow;
    trigger.setAttribute('aria-expanded', 'true'); document.body.style.overflow = 'hidden';
    dialog.showModal(); closeButton.focus({ preventScroll: true });
  }
  // A route change dismisses the transient layer, without adding a history entry.
  window.addEventListener('hashchange', closeIfOpen);
  ensureDialog();
  return { open, closeIfOpen, get isOpen() { return Boolean(dialog?.open); } };
})();
