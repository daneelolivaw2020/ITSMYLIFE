'use strict';

window.periodBoard = (() => {
  const DAY = 86400000;
  const CYCLE_ANCHOR='2026-12-14';
  const state = { offset:0, anchor:null, today:null, collapsed:new Set(), scrollY:0, selectedDay:null, origin:null, ficheReturn:null };
  let mounted = null, request = 0, tooltip = null, tooltipTrigger = null;
  // Fit the complete title to its remaining flex width, leaving both totals intact.
  function fitRealmTitles(root) {
    for (const title of root.querySelectorAll('.period-realm-title')) {
      // Resolve the relative design token to CSS pixels before measuring.
      title.style.removeProperty('font-size');
      const target = parseFloat(getComputedStyle(title).fontSize);
      if (!Number.isFinite(target) || target <= 0) continue;
      const range = document.createRange(); range.selectNodeContents(title);
      const textWidth = range.getBoundingClientRect().width;
      const available = title.getBoundingClientRect().width;
      if (textWidth > available) title.style.fontSize = (target * (available - .5) / textWidth) + 'px';
    }
  }
  document.fonts?.addEventListener('loadingdone',()=>{if(mounted?.root.isConnected)fitRealmTitles(mounted.root);});
  let observedWidth = null;
  const titleObserver = new ResizeObserver(entries => {
    const width = entries[0]?.contentRect.width;
    if (width !== observedWidth && mounted?.root.isConnected) {
      observedWidth = width; fitRealmTitles(mounted.root);
    }
  });
  const node = (tag, cls, text) => { const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;return n; };
  const icon = name => lucide.createElement(lucide[name], { 'aria-hidden':'true',focusable:'false' });
  const isoNumber = iso => Date.parse(iso+'T00:00:00Z');
  const iso = number => new Date(number).toISOString().slice(0,10);
  function cycleStart(day) { return iso(isoNumber(CYCLE_ANCHOR)+Math.floor((isoNumber(day)-isoNumber(CYCLE_ANCHOR))/(14*DAY))*14*DAY); }
  function dates() { const start=isoNumber(state.anchor)+state.offset*14*DAY;return Array.from({length:14},(_,i)=>iso(start+i*DAY)); }
  function open(realm=null,day=null){
    if(document.body.dataset.screen!=='tablero')state.origin=location.hash||'#/';
    state.anchor=null;state.ficheReturn=null;
    location.hash='/board'+(realm?'/'+realm:'')+(day&&day!==dayGemRecords.civilDay()?'?day='+day:'');
  }
  function back(){location.hash=state.origin||'/';state.origin=null;return true;}
  function backFromFiche(){
    if(!state.ficheReturn)return false;
    location.hash=state.ficheReturn;state.ficheReturn=null;return true;
  }
  function label(day, options={day:'2-digit',month:'short'}) { return new Intl.DateTimeFormat('es-MX',{timeZone:'UTC',...options}).format(new Date(day+'T00:00:00Z')); }
  function rangeLabel(days) {
    const first=days[0],last=days[13];
    if(first.slice(0,7)===last.slice(0,7))return first.slice(8)+'–'+last.slice(8)+' '+label(last,{month:'short'}).replace('.','').toUpperCase();
    return label(first).toUpperCase()+'–'+label(last).toUpperCase();
  }
  function total(number, gold=false) { const n=viewTemplates.node("period-board-total-n", { className: 'period-total'+(gold?' period-gold':''), exactClass: true });viewTemplates.place(n, "period-board-total-n-append", "append", gemUI.icon(gold?'gold':'normal'),viewTemplates.node("period-board-total-span", { text: String(number) }));return n; }
  function closeTooltip(restore=true) {
    if(!tooltip)return false;tooltip.remove();tooltip=null;
    tooltipTrigger?.setAttribute('aria-expanded','false');tooltipTrigger?.removeAttribute('aria-describedby');
    if(restore&&tooltipTrigger?.isConnected)tooltipTrigger.focus({preventScroll:true});tooltipTrigger=null;return true;
  }
  function showTooltip(trigger, day, cell) {
    if(tooltipTrigger===trigger){closeTooltip();return;}closeTooltip(false);
    tooltipTrigger=trigger;tooltip=viewTemplates.node("period-board-show-tooltip-tooltip");tooltip.id='period-gem-origin';tooltip.setAttribute('role','tooltip');
    viewTemplates.place(tooltip, "period-board-show-tooltip-content-append", "append", viewTemplates.node("period-board-show-tooltip-div", { text: label(day,{day:'numeric',month:'long',year:'numeric'}) }));
    for(const [type, name] of [['normal','Normal'],['gold','Dorada']]) {
      if(!cell[type].length)continue;viewTemplates.place(tooltip, "period-board-show-tooltip-content-append-2", "append", viewTemplates.node("period-board-show-tooltip-strong", { text: type==='gold'?name+' · '+cell.gold.length:name }));
      const descriptions=new Set();
      for(const origin of cell[type]) {
        if(origin.actionDescription)descriptions.add('Acción: '+origin.actionDescription);
        if(origin.criterionDescription)descriptions.add('Criterio: '+origin.criterionDescription);
      }
      if(!descriptions.size)viewTemplates.place(tooltip, "period-board-show-tooltip-content-append-3", "append", viewTemplates.node("period-board-show-tooltip-p"));
      else for(const description of descriptions)viewTemplates.place(tooltip, "period-board-show-tooltip-content-append-4", "append", viewTemplates.node("period-board-show-tooltip-p-2", { text: description }));
    }
    const id=trigger.closest('[data-category-id]')?.dataset.categoryId;
    tooltip.append(cutUI.button('Explicar resultados',()=>{closeTooltip();scoreInsights.show(day,id);}));
    document.body.append(tooltip);trigger.setAttribute('aria-expanded','true');trigger.setAttribute('aria-describedby',tooltip.id);
    const rect=trigger.getBoundingClientRect(),tip=tooltip.getBoundingClientRect();
    tooltip.style.left=Math.max(8,Math.min(rect.left,innerWidth-tip.width-8))+'px';
    tooltip.style.top=(rect.bottom+tip.height+8<innerHeight?rect.bottom+5:Math.max(8,rect.top-tip.height-5))+'px';
  }
  function rememberPosition() { if(mounted?.root.isConnected&&document.body.dataset.screen==='tablero')state.scrollY=window.scrollY; }
  async function draw(focusRealm=null) {
    if(!mounted)return;const current=mounted,version=++request,days=dates();closeTooltip(false);
    let projection;
    try { projection=await dayGemRecords.readPeriod({start:days[0],end:days[13],categoryIds:current.catalog.categories.map(c=>c.id)}); }
    catch { if(version===request&&document.body.dataset.screen==='tablero'){viewTemplates.place(current.root, "period-board-draw-content-replace-children", "replaceChildren", viewTemplates.node("period-board-draw-p"));}return; }
    if(version!==request||mounted!==current||document.body.dataset.screen!=='tablero')return;
    const root=current.root;root.replaceChildren();root.dataset.start=days[0];root.dataset.end=days[13];
    const bar=viewTemplates.node("period-board-draw-bar");
    const back=viewTemplates.node("period-board-draw-back");viewTemplates.place(back, "period-board-draw-back-append", "append", icon('ArrowLeft'));back.onclick=()=>appBack();
    const selector=viewTemplates.node("period-board-draw-selector");
    const previous=viewTemplates.node("period-board-draw-previous");previous.dataset.periodMove='-1';viewTemplates.place(previous, "period-board-draw-previous-append", "append", icon('ChevronLeft'));
    const next=viewTemplates.node("period-board-draw-next");next.dataset.periodMove='1';viewTemplates.place(next, "period-board-draw-next-append", "append", icon('ChevronRight'));
    const range=viewTemplates.node("period-board-draw-range", { text: rangeLabel(days) });range.setAttribute('aria-label',label(days[0],{day:'numeric',month:'long',year:'numeric'})+' a '+label(days[13],{day:'numeric',month:'long',year:'numeric'}));
    previous.onclick=()=>{state.offset--;state.scrollY=0;draw();};next.onclick=()=>{state.offset++;state.scrollY=0;draw();};viewTemplates.place(selector, "period-board-draw-selector-append", "append", previous,range,next);
    const normal=total(projection.totals.normal);normal.dataset.periodTotal='normal';normal.setAttribute('aria-label','Normales globales del periodo: '+projection.totals.normal);
    const gold=total(projection.totals.gold,true);gold.dataset.periodTotal='gold';gold.setAttribute('aria-label','Doradas globales del periodo: '+projection.totals.gold);
    const menu=viewTemplates.node("period-board-draw-menu");menu.dataset.toolsTrigger='';viewTemplates.place(menu, "period-board-draw-menu-append", "append", icon('Menu'));menu.onclick=()=>toolsDrawer.open(menu);
    const title=viewTemplates.node("period-board-draw-title"),summary=viewTemplates.node("period-board-draw-summary"),legend=viewTemplates.node("period-board-draw-legend");
    viewTemplates.place(title, "period-board-draw-title-append", "append", back,viewTemplates.node("period-board-draw-h1"),menu);
    viewTemplates.place(summary, "period-board-draw-summary-append", "append", selector,normal,gold);
    const headers=viewTemplates.node("period-board-draw-headers");
    for(const day of days){
      const heading=viewTemplates.node("period-board-draw-heading", { text: day.slice(8) });
      heading.dateTime=day;heading.dataset.today=String(day===cutData.today());
      heading.dataset.future=String(day>cutData.today());
      heading.setAttribute('aria-label',label(day,{day:'numeric',month:'long',year:'numeric'}));
      viewTemplates.place(headers, "period-board-draw-headers-append", "append", heading);
    }
    viewTemplates.place(legend, "period-board-draw-legend-append", "append", viewTemplates.node("period-board-draw-span"),headers);
    viewTemplates.place(bar, "period-board-draw-bar-append", "append", title,summary,legend);viewTemplates.place(root, "period-board-draw-content-append", "append", bar);
    const status=viewTemplates.node("period-board-draw-status", { text: projection.sourceAvailable?'Registros actuales del periodo.':'Sin fuente de registros conectada; periodo vacío.' });viewTemplates.place(root, "period-board-draw-content-append-2", "append", status);
    current.catalog.realms.forEach((realm,index)=>{
      const section=viewTemplates.node("period-board-draw-callback-section");section.dataset.periodRealm=realm.id;section.style.setProperty('--realm-fill',realm.color);
      const categories=current.catalog.categories.filter(c=>c.realm===realm.id),counts=categories.reduce((a,c)=>({normal:a.normal+projection.categories[c.id].normal,gold:a.gold+projection.categories[c.id].gold}),{normal:0,gold:0});
      const toggle=viewTemplates.node("period-board-draw-callback-toggle");toggle.dataset.collapseRealm=realm.id;toggle.setAttribute('aria-expanded',String(!state.collapsed.has(realm.id)));toggle.setAttribute('aria-controls','period-rows-'+realm.id);
      const image=viewTemplates.node("period-board-draw-callback-image");image.src=realm.icon;const title=viewTemplates.node("period-board-draw-callback-title", { text: 'KINGDOM '+['I','II','III','IV','V'][index]+'. '+realm.name.toUpperCase() });
      const sums=viewTemplates.node("period-board-draw-callback-sums");viewTemplates.place(sums, "period-board-draw-callback-sums-append", "append", total(counts.normal),total(counts.gold,true));sums.dataset.realmNormal=counts.normal;sums.dataset.realmGold=counts.gold;
      const chevron=icon(state.collapsed.has(realm.id)?'ChevronDown':'ChevronUp');chevron.classList.add('period-chevron');viewTemplates.place(toggle, "period-board-draw-callback-toggle-append", "append", image,title,sums,chevron);
      const rows=viewTemplates.node("period-board-draw-callback-rows");rows.id='period-rows-'+realm.id;rows.hidden=state.collapsed.has(realm.id);
      toggle.onclick=()=>{closeTooltip(false);rows.hidden=!rows.hidden;if(rows.hidden)state.collapsed.add(realm.id);else state.collapsed.delete(realm.id);toggle.setAttribute('aria-expanded',String(!rows.hidden));const replacement=icon(rows.hidden?'ChevronDown':'ChevronUp');replacement.classList.add('period-chevron');toggle.lastElementChild.replaceWith(replacement);};
      for(const category of categories){
        const data=projection.categories[category.id],row=viewTemplates.node("period-board-draw-callback-row");row.dataset.categoryId=category.id;
        const open=()=>{
          rememberPosition();state.ficheReturn=location.hash;
          const day=days.includes(state.selectedDay)?state.selectedDay:days.includes(cutData.today())?cutData.today():days[0]<=cutData.today()?days[0]:cutData.today();
          current.openFiche(category,day);
        };
        row.onclick=event=>{if(!event.target.closest('[data-gem-cell]'))open();};
        const stripe=viewTemplates.node("period-board-draw-callback-stripe");
        const portrait=viewTemplates.node("period-board-draw-callback-portrait");portrait.setAttribute('aria-label','Abrir ficha '+category.id+'. '+category.name);
        const avatar=viewTemplates.node("period-board-draw-callback-avatar");avatar.src=category.avatar;viewTemplates.place(portrait, "period-board-draw-callback-portrait-append", "append", avatar);
        const center=viewTemplates.node("period-board-draw-callback-center"),name=viewTemplates.node("period-board-draw-callback-name", { text: category.id+'. '+category.name.toUpperCase() });name.setAttribute('aria-label','Abrir ficha '+category.id+'. '+category.name);
        const grid=viewTemplates.node("period-board-draw-callback-grid");
        for(const day of days){
          const future=day>cutData.today(),cell=future?{normal:[],gold:[]}:data.days[day]||{normal:[],gold:[]},kind=cell.gold.length||cell.normal.length?'earned':future?'future':'none';
          const gem=node(kind==='earned'?'button':'span','period-cell');gem.dataset.gemCell='';gem.dataset.day=day;gem.dataset.state=kind;gem.dataset.gems=cell.normal.length?(cell.gold.length?'both':'normal'):cell.gold.length?'gold':'empty';
          gem.setAttribute('aria-label',label(day,{day:'numeric',month:'long',year:'numeric'})+': '+gemUI.describe(cell,future));
          gem.dataset.today=String(day===cutData.today());
          const symbols=viewTemplates.node("period-board-draw-callback-symbols");
          if(cell.normal.length)viewTemplates.place(symbols, "period-board-draw-callback-symbols-append", "append", gemUI.icon('normal'));
          if(cell.gold.length){
            viewTemplates.place(symbols, "period-board-draw-callback-symbols-append-2", "append", gemUI.icon('gold'));
            if(cell.gold.length>1)viewTemplates.place(symbols, "period-board-draw-callback-symbols-append-3", "append", viewTemplates.node("period-board-draw-callback-period-gold-count", { text: String(cell.gold.length) }));
          }
          if(kind==='none')viewTemplates.place(symbols, "period-board-draw-callback-symbols-append-4", "append", icon('Diamond'));
          viewTemplates.place(gem, "period-board-draw-callback-content-append", "append", symbols);
          if(kind==='earned'){gem.type='button';gem.setAttribute('aria-expanded','false');gem.onclick=event=>{event.stopPropagation();showTooltip(gem,day,cell);};}
          else gem.onclick=event=>event.stopPropagation();
          viewTemplates.place(grid, "period-board-draw-callback-grid-append", "append", gem);
        }
        viewTemplates.place(center, "period-board-draw-callback-center-append", "append", name);
        const categoryTotals=viewTemplates.node("period-board-draw-callback-category-totals");categoryTotals.dataset.categoryNormal=data.normal;categoryTotals.dataset.categoryGold=data.gold;viewTemplates.place(categoryTotals, "period-board-draw-callback-category-totals-append", "append", total(data.normal),total(data.gold,true));
        viewTemplates.place(center, "period-board-draw-callback-center-append-2", "append", categoryTotals);viewTemplates.place(row, "period-board-draw-callback-row-append", "append", stripe,portrait,center,grid);viewTemplates.place(rows, "period-board-draw-callback-rows-append", "append", row);
      }
      viewTemplates.place(section, "period-board-draw-callback-section-append", "append", toggle,rows);viewTemplates.place(root, "period-board-draw-callback-content-append-2", "append", section);
    });
    requestAnimationFrame(()=>{
      if(mounted!==current||!root.isConnected)return;
      fitRealmTitles(root);
      if(focusRealm){const section=root.querySelector('[data-period-realm="'+focusRealm+'"]');section?.scrollIntoView({block:'start'});window.scrollBy(0,-bar.getBoundingClientRect().height);}
      else window.scrollTo(0,state.scrollY);
    });
  }
  async function mount(host,catalog,realm,{selectedDay,fromHome,openFiche}) {
    const today=dayGemRecords.civilDay();
    if(fromHome||!state.anchor||today!==state.today||(selectedDay&&selectedDay!==state.selectedDay)){
      state.today=today;state.selectedDay=dayGemRecords.validDay(selectedDay)?selectedDay:null;
      state.anchor=cycleStart(state.selectedDay||today);state.offset=0;state.scrollY=0;
    }
    if(fromHome&&realm)state.collapsed.delete(realm.id);
    const root=viewTemplates.node("period-board-mount-root");viewTemplates.place(host, "period-board-mount-content-append", "append", root);mounted={host,catalog,root,openFiche};
    titleObserver.disconnect(); observedWidth=null; titleObserver.observe(root);
    await draw(fromHome?realm?.id:null);
  }
  async function refresh(){rememberPosition();await draw();}
  document.addEventListener('pointerdown',event=>{if(tooltip&&!tooltip.contains(event.target)&&!tooltipTrigger?.contains(event.target))closeTooltip(false);});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&tooltip&&!window.toolsDrawer?.isOpen){event.preventDefault();closeTooltip();}});
  const refreshVisible=()=>{if(mounted?.root.isConnected&&document.body.dataset.screen==='tablero')return refresh();};
  return { mount, refresh, refreshVisible, rememberPosition, closeTooltip, open, back, backFromFiche, cycleStart };
})();
