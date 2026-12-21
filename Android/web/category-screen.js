'use strict';

window.categoryScreen = (() => {
  const sections=[['identity','Identidad','Target'],['dream','Big Dream','Star'],['desired','Estado deseado','Flag'],['standards','Good Life Standards','Infinity'],['transformations','Transformaciones','Zap']];
  const canonical=['Identity','Big Dream','Desired State','Good Life Standards','Transformations'];
  const tabs=[['overview','Overview','LayoutGrid'],['ficha','Ficha','BookOpen'],['acciones','Actions','CircleCheck'],['tareas','To-Do','ListChecks'],['progreso','Progress','TrendingUp'],['notas','Notes','NotebookPen']];
  let tab='overview', mounted=null, origin=null, originTrigger=null;
  const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const icon=name=>lucide.createElement(lucide[name],{'aria-hidden':'true',focusable:'false'});
  function button(label,glyph,click,cls='') {const b=node('button',cls);b.type='button';b.setAttribute('aria-label',label);if(glyph)b.append(icon(glyph));else b.textContent=label;b.onclick=click;return b;}
  function total(value,gold=false) {const n=node('span','category-toolbar-total'+(gold?' category-gold':''));n.append(icon('Gem'),node('span','',value==null?'—':String(value)));return n;}
  function error(host,e) {host.append(node('p','category-error',e.message||'No disponible'));}
  function closeOrigin(restore=true) {
    if(!origin)return false;
    origin.remove();origin=null;
    originTrigger?.removeAttribute('aria-describedby');
    if(restore&&originTrigger?.isConnected)originTrigger.focus({preventScroll:true});
    originTrigger=null;return true;
  }
  function splitMarkdown(markdown) {
    const matches=[...markdown.matchAll(/^## (.+)\r?$/gm)];
    if(matches.length!==5||matches.some((m,i)=>m[1].replace(/\r$/,'')!==canonical[i]))throw new Error('La ficha original no contiene los cinco apartados esperados');
    return {intro:markdown.slice(0,matches[0].index),bodies:matches.map((m,i)=>markdown.slice(m.index+m[0].length,matches[i+1]?.index??markdown.length))};
  }
  function detail(host,label,glyph) {const d=node('details','category-section'),s=node('summary','');s.append(icon(glyph),node('span','',label),icon('ChevronDown'));s.lastChild.classList.add('category-section-chevron');d.append(s);host.append(d);return d;}
  async function documentTab(current,panel) {
    const parsed=current.document;
    const {rows}=await current.read();
    const overrides=rows.filter(r=>r.kind==='section'&&r.categoryId===current.category.id);
    if(!panel.isConnected)return;
    function paintDocument(id,label,glyph,original,status,{visible=false,axes=false}={}) {
      const d=visible?node('section','category-introduction'):detail(panel,label,glyph),body=node('div','category-section-body');d.dataset.documentId=id;body.dataset.sectionId=id;if(visible)panel.append(d);d.append(body);
      let text=overrides.find(r=>r.id===id)?.text??original;
      const paint=()=>{body.replaceChildren();if(text.trim()){
        if(axes){const matches=[...text.matchAll(/^#{1,6}\s+(?:\*\*)?Eje\s+\d+[^\r\n]*\r?$/gim)];if(!matches.length)body.append(current.markdownFragment(text));else{const preamble=text.slice(0,matches[0].index);if(preamble.trim())body.append(current.markdownFragment(preamble));matches.forEach((match,i)=>{const axis=detail(body,match[0].replace(/^#+\s*/,'').replace(/\*\*/g,''),'Target'),content=node('div','category-section-body');axis.dataset.axisIndex=String(i);content.append(current.markdownFragment(text.slice(match.index+match[0].length,matches[i+1]?.index??text.length)));axis.append(content);});}}
        else body.append(current.markdownFragment(text));
      }else body.append(node('p','category-muted',status==='ausente'?'Apartado ausente en origen.':'Sección vacía en origen.'));
        body.append(button('Editar '+label,null,()=>{
          const form=cutUI.dialog('Editar '+label,{glyph:'BookOpen'}),field=cutUI.field(form,'Markdown de '+label,'textarea',text);
          field.classList.add('cut-markdown-editor');field.focus();
          cutUI.submit(form,'Guardar sección',async()=>{
            if(field.value!==text){await categoryRepository.saveSection(current.category.id,id,field.value,original);current.invalidate();}
            text=field.value;paint();
          });
        },'category-edit'));
      };paint();
    }
    const intro=parsed.intro.replace(/^# .*(?:\r?\n|$)/,'');
    if(intro.trim()||overrides.some(r=>r.id==='introduction'))paintDocument('introduction','Introducción original','BookOpen',intro,undefined,{visible:true});
    const visibleDoc=doc=>!/^Portada\s*[·–-]\s*(Ficha Maestra|Prioridades)\s*$/i.test(doc.title)&&!/^Documento\s*[·–-]\s*1\.2\s+Mapeo/i.test(doc.title);
    for(const doc of current.documentation?.documents||[])if(doc.title.startsWith('Portada')&&visibleDoc(doc))paintDocument(doc.id,doc.title,'BookOpen',doc.markdown,doc.status,{visible:true});
    sections.forEach(([id,label,glyph],index)=>paintDocument(id,label,glyph,parsed.bodies[index],current.documentation?.sectionStates[index]?.status));
    for(const doc of current.documentation?.documents||[])if(!doc.title.startsWith('Portada')&&visibleDoc(doc)){const axes=/^Documento\s*[·–-]\s*4\.2\b/i.test(doc.title);paintDocument(doc.id,axes?'Ejes, Metas y Proyectos':doc.title,'BookOpen',doc.markdown,doc.status,{axes});}
  }
  function showOrigin(panel,trigger,day,cell) {
    closeOrigin(false);originTrigger=trigger;origin=node('div','category-origin');origin.setAttribute('role','tooltip');origin.id='category-gem-origin';origin.tabIndex=-1;
    origin.append(button('Cerrar origen','X',()=>closeOrigin()),node('strong','',new Intl.DateTimeFormat('es-MX',{timeZone:'UTC',dateStyle:'long'}).format(new Date(day+'T00:00:00Z'))));
    for(const [type,label] of [['normal','Normal'],['gold','Dorada']])if(cell[type].length){origin.append(node('p','',type==='gold'?label+' · '+cell.gold.length:label));const descriptions=new Set();for(const row of cell[type]){if(row.actionDescription)descriptions.add('Acción: '+row.actionDescription);if(row.criterionDescription)descriptions.add('Criterio: '+row.criterionDescription);}for(const text of descriptions.size?descriptions:['Origen no registrado'])origin.append(node('p','',text));}
    origin.append(cutUI.button('Explicar resultados',()=>{closeOrigin();scoreInsights.show(day,mounted.category.id);}));
    panel.append(origin);trigger.setAttribute('aria-describedby',origin.id);origin.focus({preventScroll:true});origin.scrollIntoView({block:'nearest'});
  }
  async function calendarTab(current,panel) {
    const [year,month]=current.month.split('-').map(Number),start=current.month+'-01',last=new Date(Date.UTC(year,month,0)).getUTCDate(),end=current.month+'-'+String(last).padStart(2,'0');
    const {period}=await current.read();if(!panel.isConnected)return;
    const data=period(start,end);
    const nav=node('div','category-month-nav');
    const move=offset=>{const d=new Date(Date.UTC(year,month-1+offset,1));current.month=d.toISOString().slice(0,7);renderPanel(current);};
    nav.append(button('Mes anterior','ChevronLeft',()=>move(-1)),node('strong','',new Intl.DateTimeFormat('es-MX',{timeZone:'UTC',month:'long',year:'numeric'}).format(new Date(start+'T00:00:00Z')).toUpperCase()),button('Mes siguiente','ChevronRight',()=>move(1)));panel.append(nav);
    const grid=node('div','category-calendar');grid.setAttribute('aria-label','Calendario mensual de gemas');
    for(const day of ['L','M','M','J','V','S','D'])grid.append(node('span','category-weekday',day));
    const weekday=(new Date(start+'T00:00:00Z').getUTCDay()+6)%7;
    for(let i=0;i<weekday;i++)grid.append(node('span',''));
    for(let number=1;number<=last;number++) {
      const day=current.month+'-'+String(number).padStart(2,'0'),cell=data.categories[current.category.id].days[day]||{normal:[],gold:[]},future=day>cutData.today(),state=cell.gold.length||cell.normal.length?'earned':future?'future':'none';
      const tile=node(state==='earned'?'button':'div','category-calendar-day');tile.dataset.day=day;tile.dataset.state=state;tile.dataset.today=String(day===dayGemRecords.civilDay());
      tile.setAttribute('aria-label',day+': '+gemUI.describe(cell,future));
      tile.append(node('span','',String(number)),gemUI.lanes(cell,future));
      if(state==='earned'){tile.type='button';tile.onclick=()=>showOrigin(panel,tile,day,cell);}grid.append(tile);
    }
    panel.append(grid);
  }
  function noteForm(current,record,refresh) {
    const form=cutUI.dialog(record?'Editar nota':'Nueva nota',{glyph:'NotebookPen'});
    const title=cutUI.field(form,'Título','textarea',record?.title);title.required=true;title.maxLength=500;
    const type=cutUI.field(form,'Tipo de nota','select',record?.noteType||'Nota',['Nota','Idea','Observación','Enlace','Insight'].map(name=>[name,name]));
    const url=cutUI.field(form,'URL','text',record?.url);url.inputMode='url';
    const body=cutUI.field(form,'Contenido','textarea',record?.body);
    const update=()=>{
      const link=type.value==='Enlace',label=link?'Observación (opcional)':'Contenido';
      url.parentElement.hidden=!link;url.required=link&&!(record?.noteType==='Enlace'&&!Object.hasOwn(record,'url'));
      body.parentElement.firstChild.textContent=label;body.setAttribute('aria-label',label);
    };
    type.onchange=update;update();
    cutUI.submit(form,'Guardar',async()=>{
      const data={...record,title:title.value,body:body.value,noteType:type.value};
      if(type.value==='Enlace'&&(url.value||Object.hasOwn(record||{},'url')||record?.noteType!=='Enlace'))data.url=url.value;
      await categoryRepository.save('note',current.category.id,data);await refresh();
    });
    title.focus();
  }
  async function notesTab(current,panel) {
    const refresh=()=>refreshCurrent(current);
    const snapshot=await current.read();if(!panel.isConnected)return;
    const rows=snapshot.rows.filter(r=>r.kind==='note'&&r.categoryId===current.category.id);
    cutUI.heading(panel,'Notas',cutUI.button('Nueva nota',()=>noteForm(current,null,refresh),'Plus'));
    if(!rows.length)panel.append(node('p','category-muted','Sin notas.'));
    const list=node('ul','category-list');panel.append(list);
    for(const record of rows){
      const row=node('li','');row.dataset.recordId=record.id;
      const head=node('div','cut-section-title'),title=node('div','cut-row-copy');
      title.append(node('h3','',record.title),node('small','',record.noteType));
      head.append(title,button('Editar','Pencil',()=>noteForm(current,record,refresh)),button('Eliminar','Trash2',()=>
        cutUI.confirm('Eliminar nota',record.title,async()=>{await categoryRepository.remove('note',current.category.id,record.id);await refresh();})));
      row.append(head);
      if(record.body)row.append(node('p','',record.body));
      if(record.noteType==='Enlace'){
        if(Object.hasOwn(record,'url'))row.append(node('p','',record.url));
        const valid=noteLinks.read(record);
        if(valid){const open=node('a','','Abrir');open.href=noteLinks.href(valid);open.rel='noopener noreferrer';open.referrerPolicy='no-referrer';open.onclick=e=>{try{const checked=noteLinks.read(record);if(!checked)throw new Error('URL inválida');open.href=noteLinks.href(checked);}catch(problem){e.preventDefault();error(row,problem);}};row.append(open);}
        else row.append(node('p','category-muted','Sin URL válida para abrir. El contenido original se conserva.'));
      }
      list.append(row);
    }
  }
  async function renderPanel(current) {
    if(!current.root.isConnected)return;
    const active=tab;
    closeOrigin(false);const panel=node('section','category-panel');panel.id='category-panel';panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','category-tab-'+tab);current.panel.replaceWith(panel);current.panel=panel;
    current.root.querySelectorAll('[role="tab"]').forEach(b=>{b.setAttribute('aria-selected',String(b.dataset.tab===active));b.tabIndex=b.dataset.tab===active?0:-1;});
    try {
      if(active==='ficha')await documentTab(current,panel);
      if(active==='overview')await categorySix.overview(current,panel,id=>selectTab(current,id),()=>refreshCurrent(current));
      if(active==='progreso'){await calendarTab(current,panel);if(panel.isConnected)await categorySix.evolution(current,panel,()=>refreshCurrent(current));}
      if(active==='tareas')await categorySix.todo(current,panel,()=>refreshCurrent(current));
      if(active==='notas')await notesTab(current,panel);
      if(active==='acciones')await categorySix.actions(current,panel);
    }catch(e){if(panel.isConnected)error(panel,e);}
  }
  function selectTab(current,id){
    if(id===tab)return;
    tab=id;
    const [path,query]=location.hash.split('?'),params=new URLSearchParams(query);
    params.set('tab',id);window.history.replaceState(window.history.state,'',path+'?'+params);
    return renderPanel(current);
  }
  function refreshCurrent(current){
    if(!current.root.isConnected)return;
    current.refreshRequested=true;
    current.refreshing??=(async()=>{
      while(current.refreshRequested&&current.root.isConnected){
        current.refreshRequested=false;
        current.invalidate();
        await Promise.all([current.updateHeader(),renderPanel(current)]);
      }
    })().finally(()=>{current.refreshing=null;});
    return current.refreshing;
  }
  async function mount(host,catalog,category,realm,{markdown,documentation,markdownFragment,openCategory,selectedDay,initialTab}) {
    closeOrigin(false);const parsed=splitMarkdown(markdown),root=node('div','category-screen');host.replaceChildren(root);
    const today=dayGemRecords.civilDay(),day=dayGemRecords.validDay(selectedDay)?selectedDay:today,start=cutData.shift(day,-13);
    const current={root,category,realm,document:parsed,documentation,markdownFragment,month:day.slice(0,7),selectedDay:day};mounted=current;
    tab=tabs.some(([id])=>id===initialTab)?initialTab:'overview';
    let snapshot;
    current.invalidate=()=>{snapshot=null;};
    current.read=()=>snapshot??=cutData.store.readAll().then(rows=>{
      const history=scoreEngine.timeline(rows);
      const period=(start,end)=>dayGemRecords.project({start,end,categoryIds:[category.id]},
        history.days.filter(date=>date>=start&&date<=end).flatMap(date=>scoreEngine.gemRows(history.result(date),category.id)));
      const model=characterEvolution.progress(rows,category.id,history);
      return {rows,history,period,model};
    });
    const toolbar=node('div','category-toolbar'),index=catalog.categories.findIndex(c=>c.id===category.id);
    const selector=node('div','category-selector');
    const previous=button('Categoría anterior','ChevronLeft',()=>openCategory(catalog.categories[index-1],tab)),next=button('Categoría siguiente','ChevronRight',()=>openCategory(catalog.categories[index+1],tab));previous.disabled=index===0;next.disabled=index===catalog.categories.length-1;
    const chooser=node('select','category-selected-name');chooser.setAttribute('aria-label','Elegir ficha');for(const item of catalog.categories){const option=node('option','',item.id+'. '+item.name.toUpperCase());option.value=item.id;chooser.append(option);}chooser.value=category.id;chooser.onchange=()=>{const item=catalog.categories.find(c=>c.id===chooser.value);if(item&&item.id!==category.id)openCategory(item,tab);};selector.append(previous,chooser,next);components.picker(chooser,true);
    const normal=total(null),gold=total(null,true),menu=button('Menú','Menu',()=>toolsDrawer.open(menu));menu.dataset.toolsTrigger='';menu.setAttribute('aria-haspopup','dialog');menu.setAttribute('aria-controls','tools-drawer');menu.setAttribute('aria-expanded','false');
    normal.setAttribute('aria-label','Normales acumuladas de la categoría');gold.setAttribute('aria-label','Doradas acumuladas de la categoría');
    toolbar.append(button('Volver al tablero','ArrowLeft',()=>appBack()),selector,normal,gold,menu);root.append(toolbar);
    const hero=node('section','category-hero'),avatar=node('img','');avatar.src=category.avatar;avatar.alt='';
    const info=node('div','category-identity'),score=node('p','six-category-score'),nextScore=node('div','category-next-score');
    info.append(node('p','category-realm',realm.name),node('h1','',category.name),node('p','category-character',category.character),score,nextScore);
    hero.append(avatar,info);const progress=node('div','category-progress'),days=node('div','category-progress-days');
    days.setAttribute('aria-label','Gemas del '+start+' al '+day);
    const calendar=button('Ver calendario','CalendarDays',()=>selectTab(current,'progreso'),'category-calendar-link');
    calendar.append(node('span','','14 días'));progress.append(days,calendar);hero.append(progress);root.append(hero);
    const nav=node('nav','category-tabs');nav.setAttribute('role','tablist');nav.setAttribute('aria-label','Secciones de categoría');
    tabs.forEach(([id,label,glyph],i)=>{const b=button(label,glyph,()=>selectTab(current,id));b.append(node('span','',label));b.dataset.tab=id;b.id='category-tab-'+id;b.setAttribute('role','tab');b.setAttribute('aria-controls','category-panel');b.onkeydown=e=>{let target;if(e.key==='ArrowRight')target=(i+1)%tabs.length;if(e.key==='ArrowLeft')target=(i+tabs.length-1)%tabs.length;if(e.key==='Home')target=0;if(e.key==='End')target=tabs.length-1;if(target!==undefined){e.preventDefault();nav.children[target].click();nav.children[target].focus();}};nav.append(b);});
    root.append(nav);current.panel=node('section','category-panel');root.append(current.panel);
    current.updateHeader=async()=>{
      try{
        const {period,model}=await current.read();if(mounted!==current||!root.isConnected)return;
        const data=period(start,day).categories[category.id];avatar.src=category.avatar;
        const number=new Intl.NumberFormat('en-US');
        normal.lastElementChild.textContent=number.format(model.totals.normal);
        gold.lastElementChild.textContent=number.format(model.totals.gold);
        score.replaceChildren(node('span','','Category Score '+number.format(model.totals.score)),node('span','category-level','Nivel '+model.level));
        const goal=model.requirements.find(item=>item.kind==='score');
        nextScore.replaceChildren();nextScore.hidden=!goal;
        if(goal){
          const meter=node('progress','');meter.max=Math.max(1,goal.value);meter.value=goal.value===0?1:Math.min(goal.current,goal.value);
          meter.setAttribute('aria-label','Category Score para nivel '+model.next.level);
          nextScore.append(meter,node('small','','Nivel '+model.next.level+' · '+number.format(goal.current)+' / '+number.format(goal.value)+' score'));
        }
        days.replaceChildren();
        for(let i=0;i<14;i++){
          const date=cutData.shift(start,i),cell=data.days[date]||{normal:[],gold:[]};
          const lanes=gemUI.lanes(cell,date>today);lanes.title=date+': '+gemUI.describe(cell,date>today);
          if(date===day)lanes.dataset.selected='true';
          days.append(lanes);
        }
      }catch(e){if(root.isConnected)error(hero,e);}
    };
    await Promise.all([current.updateHeader(),renderPanel(current)]);
  }
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&closeOrigin())e.preventDefault();});
  window.addEventListener('gamify-daily-changed',()=>{if(mounted?.root.isConnected)refreshCurrent(mounted);});
  return {mount,closeOrigin};
})();

