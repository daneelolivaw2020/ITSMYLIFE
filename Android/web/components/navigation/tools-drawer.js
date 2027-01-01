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
  function destinations(){
    const tracker=id=>()=>cutHome.trackerLog(id,window.currentHomeDay()).catch(error=>cutUI.showError(document.querySelector('main'),error));
    return {forge:()=>forgeScreen.open(),lists:()=>listScreen.open(),journal:()=>bulletJournal.open(),
      'gem-hunting':()=>extraTools.open('gem-hunting'),backlog:()=>extraTools.open('backlog'),display:()=>displayScreen.open(),
      campaigns:()=>campaignScreen.open(),challenges:()=>challengeScreen.open(),board:()=>periodBoard.open(),
      review:()=>bulletJournal.open(cutData.shift(cutData.today(),-1),true),huawei:()=>huaweiScreen.open(),
      expenses:tracker('expenses'),'food-log':tracker('food-log'),help:()=>helpCenter.open(),settings:()=>cutFeedback.openSettings()};
  }
  function homeBar(host){
    const bar=viewTemplates.clone('home-tools-bar'),actions=destinations();
    for(const marker of bar.querySelectorAll('[data-icon]'))marker.replaceWith(lucide.createElement(lucide[marker.dataset.icon],{'aria-hidden':'true',focusable:'false'}));
    for(const item of bar.querySelectorAll('[data-action]'))item.onclick=()=>actions[item.dataset.action]();
    host.append(bar);
  }
  function ensureDialog() {
    if (dialog) return;
    dialog = viewTemplates.clone('tools-drawer-shell');
    closeButton = viewTemplates.hook(dialog,'close');
    closeButton.onclick = closeIfOpen;
    for(const marker of dialog.querySelectorAll('[data-icon]')){
      const name=marker.dataset.icon;
      marker.replaceWith(lucide.createElement(lucide[name]||lucide.Hammer,{'aria-hidden':'true',focusable:'false'}));
    }
    const actions=destinations();
    for(const item of dialog.querySelectorAll('[data-action]')){
      const id=item.dataset.action;
      if(id==='home'){item.onclick=closeIfOpen;continue;}
      if(!actions[id])throw Error('Destino desconocido: '+id);
      item.onclick=event=>{event.preventDefault();closeIfOpen();actions[id]();};
    }
    const version=viewTemplates.hook(dialog,'version');
    fetch('build-info.json').then(r=>r.ok?r.json():null).then(info=>{if(info)version.textContent='v'+info.version+' · '+info.date;}).catch(()=>{});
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
  return { init:ensureDialog, homeBar, open, closeIfOpen, get isOpen() { return Boolean(dialog?.open); } };
})();
