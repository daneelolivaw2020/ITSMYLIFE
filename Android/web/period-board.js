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
  function total(number, gold=false) { const n=node('span','period-total'+(gold?' period-gold':''));n.append(gemUI.icon(gold?'gold':'normal'),node('span','',String(number)));return n; }
  function closeTooltip(restore=true) {
    if(!tooltip)return false;tooltip.remove();tooltip=null;
    tooltipTrigger?.setAttribute('aria-expanded','false');tooltipTrigger?.removeAttribute('aria-describedby');
    if(restore&&tooltipTrigger?.isConnected)tooltipTrigger.focus({preventScroll:true});tooltipTrigger=null;return true;
  }
  function showTooltip(trigger, day, cell) {
    if(tooltipTrigger===trigger){closeTooltip();return;}closeTooltip(false);
    tooltipTrigger=trigger;tooltip=node('div','period-tooltip');tooltip.id='period-gem-origin';tooltip.setAttribute('role','tooltip');
    tooltip.append(node('div','',label(day,{day:'numeric',month:'long',year:'numeric'})));
    for(const [type, name] of [['normal','Normal'],['gold','Dorada']]) {
      if(!cell[type].length)continue;tooltip.append(node('strong','',type==='gold'?name+' · '+cell.gold.length:name));
      const descriptions=new Set();
      for(const origin of cell[type]) {
        if(origin.actionDescription)descriptions.add('Acción: '+origin.actionDescription);
        if(origin.criterionDescription)descriptions.add('Criterio: '+origin.criterionDescription);
      }
      if(!descriptions.size)tooltip.append(node('p','','Origen no registrado'));
      else for(const description of descriptions)tooltip.append(node('p','',description));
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
    catch { if(version===request&&document.body.dataset.screen==='tablero'){current.root.replaceChildren(node('p','', 'No se pudieron consultar los registros.'));}return; }
    if(version!==request||mounted!==current||document.body.dataset.screen!=='tablero')return;
    const root=current.root;root.replaceChildren();root.dataset.start=days[0];root.dataset.end=days[13];
    const bar=node('div','period-toolbar');bar.setAttribute('aria-label','Controles del tablero');
    const back=node('button','period-back');back.type='button';back.setAttribute('aria-label','Volver a Inicio');back.append(icon('ArrowLeft'));back.onclick=()=>appBack();
    const selector=node('div','period-selector');
    const previous=node('button','');previous.type='button';previous.dataset.periodMove='-1';previous.setAttribute('aria-label','14 días anteriores');previous.append(icon('ChevronLeft'));
    const next=node('button','');next.type='button';next.dataset.periodMove='1';next.setAttribute('aria-label','14 días siguientes');next.append(icon('ChevronRight'));
    const range=node('span','period-range',rangeLabel(days));range.setAttribute('aria-label',label(days[0],{day:'numeric',month:'long',year:'numeric'})+' a '+label(days[13],{day:'numeric',month:'long',year:'numeric'}));
    previous.onclick=()=>{state.offset--;state.scrollY=0;draw();};next.onclick=()=>{state.offset++;state.scrollY=0;draw();};selector.append(previous,range,next);
    const normal=total(projection.totals.normal);normal.dataset.periodTotal='normal';normal.setAttribute('aria-label','Normales globales del periodo: '+projection.totals.normal);
    const gold=total(projection.totals.gold,true);gold.dataset.periodTotal='gold';gold.setAttribute('aria-label','Doradas globales del periodo: '+projection.totals.gold);
    const menu=node('button','period-menu');menu.type='button';menu.dataset.toolsTrigger='';menu.setAttribute('aria-label','Menú');menu.setAttribute('aria-haspopup','dialog');menu.setAttribute('aria-controls','tools-drawer');menu.setAttribute('aria-expanded','false');menu.append(icon('Menu'));menu.onclick=()=>toolsDrawer.open(menu);
    const title=node('div','period-header'),summary=node('div','period-summary'),legend=node('div','period-date-legend');
    title.append(back,node('h1','','Tablero'),menu);
    summary.append(selector,normal,gold);
    const headers=node('div','period-day-grid');
    for(const day of days){
      const heading=node('time','period-day-label',day.slice(8));
      heading.dateTime=day;heading.dataset.today=String(day===cutData.today());
      heading.dataset.future=String(day>cutData.today());
      heading.setAttribute('aria-label',label(day,{day:'numeric',month:'long',year:'numeric'}));
      headers.append(heading);
    }
    legend.append(node('span','','14 días'),headers);
    bar.append(title,summary,legend);root.append(bar);
    const status=node('p','period-status',projection.sourceAvailable?'Registros actuales del periodo.':'Sin fuente de registros conectada; periodo vacío.');status.setAttribute('role','status');root.append(status);
    current.catalog.realms.forEach((realm,index)=>{
      const section=node('section','period-realm');section.dataset.periodRealm=realm.id;section.style.setProperty('--realm-fill',realm.color);
      const categories=current.catalog.categories.filter(c=>c.realm===realm.id),counts=categories.reduce((a,c)=>({normal:a.normal+projection.categories[c.id].normal,gold:a.gold+projection.categories[c.id].gold}),{normal:0,gold:0});
      const toggle=node('button','period-realm-toggle');toggle.type='button';toggle.dataset.collapseRealm=realm.id;toggle.setAttribute('aria-expanded',String(!state.collapsed.has(realm.id)));toggle.setAttribute('aria-controls','period-rows-'+realm.id);
      const image=node('img','');image.src=realm.icon;image.alt='';const title=node('span','period-realm-title','KINGDOM '+['I','II','III','IV','V'][index]+'. '+realm.name.toUpperCase());
      const sums=node('span','period-realm-totals');sums.append(total(counts.normal),total(counts.gold,true));sums.dataset.realmNormal=counts.normal;sums.dataset.realmGold=counts.gold;
      const chevron=icon(state.collapsed.has(realm.id)?'ChevronDown':'ChevronUp');chevron.classList.add('period-chevron');toggle.append(image,title,sums,chevron);
      const rows=node('div','period-rows');rows.id='period-rows-'+realm.id;rows.hidden=state.collapsed.has(realm.id);
      toggle.onclick=()=>{closeTooltip(false);rows.hidden=!rows.hidden;if(rows.hidden)state.collapsed.add(realm.id);else state.collapsed.delete(realm.id);toggle.setAttribute('aria-expanded',String(!rows.hidden));const replacement=icon(rows.hidden?'ChevronDown':'ChevronUp');replacement.classList.add('period-chevron');toggle.lastElementChild.replaceWith(replacement);};
      for(const category of categories){
        const data=projection.categories[category.id],row=node('div','period-category');row.dataset.categoryId=category.id;
        const open=()=>{
          rememberPosition();state.ficheReturn=location.hash;
          const day=days.includes(state.selectedDay)?state.selectedDay:days.includes(cutData.today())?cutData.today():days[0]<=cutData.today()?days[0]:cutData.today();
          current.openFiche(category,day);
        };
        row.onclick=event=>{if(!event.target.closest('[data-gem-cell]'))open();};
        const stripe=node('span','period-stripe');stripe.setAttribute('aria-hidden','true');
        const portrait=node('button','period-avatar-button');portrait.type='button';portrait.setAttribute('aria-label','Abrir ficha '+category.id+'. '+category.name);
        const avatar=node('img','');avatar.src=category.avatar;avatar.alt='';portrait.append(avatar);
        const center=node('div','period-category-center'),name=node('button','period-category-name',category.id+'. '+category.name.toUpperCase());name.type='button';name.setAttribute('aria-label','Abrir ficha '+category.id+'. '+category.name);
        const grid=node('div','period-day-grid');grid.setAttribute('aria-label','14 días, en orden cronológico');
        for(const day of days){
          const future=day>cutData.today(),cell=future?{normal:[],gold:[]}:data.days[day]||{normal:[],gold:[]},kind=cell.gold.length||cell.normal.length?'earned':future?'future':'none';
          const gem=node(kind==='earned'?'button':'span','period-cell');gem.dataset.gemCell='';gem.dataset.day=day;gem.dataset.state=kind;gem.dataset.gems=cell.normal.length?(cell.gold.length?'both':'normal'):cell.gold.length?'gold':'empty';
          gem.setAttribute('aria-label',label(day,{day:'numeric',month:'long',year:'numeric'})+': '+gemUI.describe(cell,future));
          gem.dataset.today=String(day===cutData.today());
          const symbols=node('span','period-day-symbols');symbols.setAttribute('aria-hidden','true');
          if(cell.normal.length)symbols.append(gemUI.icon('normal'));
          if(cell.gold.length){
            symbols.append(gemUI.icon('gold'));
            if(cell.gold.length>1)symbols.append(node('b','period-gold-count',String(cell.gold.length)));
          }
          if(kind==='none')symbols.append(icon('Diamond'));
          gem.append(symbols);
          if(kind==='earned'){gem.type='button';gem.setAttribute('aria-expanded','false');gem.onclick=event=>{event.stopPropagation();showTooltip(gem,day,cell);};}
          else gem.onclick=event=>event.stopPropagation();
          grid.append(gem);
        }
        center.append(name);
        const categoryTotals=node('div','period-category-totals');categoryTotals.dataset.categoryNormal=data.normal;categoryTotals.dataset.categoryGold=data.gold;categoryTotals.append(total(data.normal),total(data.gold,true));
        center.append(categoryTotals);row.append(stripe,portrait,center,grid);rows.append(row);
      }
      section.append(toggle,rows);root.append(section);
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
    const root=node('div','period-board');host.append(root);mounted={host,catalog,root,openFiche};
    titleObserver.disconnect(); observedWidth=null; titleObserver.observe(root);
    await draw(fromHome?realm?.id:null);
  }
  async function refresh(){rememberPosition();await draw();}
  document.addEventListener('pointerdown',event=>{if(tooltip&&!tooltip.contains(event.target)&&!tooltipTrigger?.contains(event.target))closeTooltip(false);});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&tooltip&&!window.toolsDrawer?.isOpen){event.preventDefault();closeTooltip();}});
  const refreshVisible=()=>{if(mounted?.root.isConnected&&document.body.dataset.screen==='tablero')return refresh();};
  return { mount, refresh, refreshVisible, rememberPosition, closeTooltip, open, back, backFromFiche, cycleStart };
})();
