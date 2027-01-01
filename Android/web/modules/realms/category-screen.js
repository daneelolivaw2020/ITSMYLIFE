'use strict';

window.categoryScreen = (() => {
  const sections=[['identity','Identidad','Target'],['dream','Big Dream','Star'],['desired','Estado deseado','Flag'],['standards','Good Life Standards','Infinity'],['transformations','Transformaciones','Zap']];
  const canonical=['Identity','Big Dream','Desired State','Good Life Standards','Transformations'];
  const tabs=[['overview','Overview','LayoutGrid'],['ficha','Ficha','BookOpen'],['acciones','Actions','CircleCheck'],['tareas','To-Do','ListChecks'],['progreso','Progress','TrendingUp'],['notas','Notes','NotebookPen']];
  let tab='overview', mounted=null, origin=null, originTrigger=null;
  const icon=name=>lucide.createElement(lucide[name],{'aria-hidden':'true',focusable:'false'});
  function button(label,glyph,click,cls=''){const b=cutUI.button(label,click,glyph);b.className=cls;return b;}
  function total(value,gold=false){const n=viewTemplates.clone('category-toolbar-total');n.classList.toggle('category-gold',gold);viewTemplates.hook(n,'icon').replaceWith(icon('Gem'));viewTemplates.hook(n,'value').textContent=value==null?'-':String(value);return n;}
  function error(host,e){const p=viewTemplates.clone('category-error');p.textContent=e.message||'No disponible';host.append(p);}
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
  function detail(host,label,glyph){const d=viewTemplates.clone('category-section');viewTemplates.hook(d,'icon').replaceWith(icon(glyph));viewTemplates.hook(d,'title').textContent=label;const chevron=icon('ChevronDown');chevron.classList.add('category-section-chevron');viewTemplates.hook(d,'chevron').replaceWith(chevron);host.append(d);return d;}
  async function documentTab(current,panel) {
    const parsed=current.document;
    const {rows}=await current.read();
    const overrides=rows.filter(r=>r.kind==='section'&&r.categoryId===current.category.id);
    if(!panel.isConnected)return;
    function paintDocument(id,label,glyph,original,status,{visible=false,axes=false}={}) {
      const d=visible?viewTemplates.clone('category-introduction'):detail(panel,label,glyph),body=viewTemplates.hook(d,'body');d.dataset.documentId=id;body.dataset.sectionId=id;if(visible)panel.append(d);
      let text=overrides.find(r=>r.id===id)?.text??original;
      const paint=()=>{body.replaceChildren();if(text.trim()){
        if(axes){const matches=[...text.matchAll(/^#{1,6}\s+(?:\*\*)?Eje\s+\d+[^\r\n]*\r?$/gim)];if(!matches.length)body.append(current.markdownFragment(text));else{const preamble=text.slice(0,matches[0].index);if(preamble.trim())body.append(current.markdownFragment(preamble));matches.forEach((match,i)=>{const axis=detail(body,match[0].replace(/^#+\s*/,'').replace(/\*\*/g,''),'Target'),content=viewTemplates.hook(axis,'body');axis.dataset.axisIndex=String(i);content.append(current.markdownFragment(text.slice(match.index+match[0].length,matches[i+1]?.index??text.length)));});}}
        else body.append(current.markdownFragment(text));
      }else {const empty=viewTemplates.clone('category-muted');empty.textContent=status==='ausente'?'Apartado ausente en origen.':'Sección vacía en origen.';body.append(empty);}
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
    closeOrigin(false);originTrigger=trigger;origin=viewTemplates.clone('category-origin');const h=name=>viewTemplates.hook(origin,name);
    h('close').replaceWith(button('Cerrar origen','X',()=>closeOrigin()));h('date').textContent=new Intl.DateTimeFormat('es-MX',{timeZone:'UTC',dateStyle:'long'}).format(new Date(day+'T00:00:00Z'));
    const items=h('items'),line=text=>{const p=viewTemplates.clone('category-origin-line');p.textContent=text;items.before(p);};
    for(const [type,label] of [['normal','Normal'],['gold','Dorada']])if(cell[type].length){line(type==='gold'?label+' · '+cell.gold.length:label);const descriptions=new Set();for(const row of cell[type]){if(row.actionDescription)descriptions.add('Acción: '+row.actionDescription);if(row.criterionDescription)descriptions.add('Criterio: '+row.criterionDescription);}for(const text of descriptions.size?descriptions:['Origen no registrado'])line(text);}
    items.remove();h('explain').replaceWith(cutUI.button('Explicar resultados',()=>{closeOrigin();scoreInsights.show(day,mounted.category.id);}));
    panel.append(origin);trigger.setAttribute('aria-describedby',origin.id);origin.focus({preventScroll:true});origin.scrollIntoView({block:'nearest'});
  }
  async function calendarTab(current,panel) {
    const [year,month]=current.month.split('-').map(Number),start=current.month+'-01',last=new Date(Date.UTC(year,month,0)).getUTCDate(),end=current.month+'-'+String(last).padStart(2,'0');
    const {period}=await current.read();if(!panel.isConnected)return;
    const data=period(start,end);
    const layout=viewTemplates.fragment('category-month'),h=name=>viewTemplates.hook(layout,name);
    const move=offset=>{const d=new Date(Date.UTC(year,month-1+offset,1));current.month=d.toISOString().slice(0,7);renderPanel(current);};
    h('previous').replaceWith(button('Mes anterior','ChevronLeft',()=>move(-1)));h('month').textContent=new Intl.DateTimeFormat('es-MX',{timeZone:'UTC',month:'long',year:'numeric'}).format(new Date(start+'T00:00:00Z')).toUpperCase();h('next').replaceWith(button('Mes siguiente','ChevronRight',()=>move(1)));
    const grid=h('grid');for(const day of ['L','M','M','J','V','S','D']){const weekday=viewTemplates.clone('category-weekday');weekday.textContent=day;grid.append(weekday);}
    const weekday=(new Date(start+'T00:00:00Z').getUTCDay()+6)%7;
    for(let i=0;i<weekday;i++)grid.append(viewTemplates.clone('category-calendar-gap'));
    for(let number=1;number<=last;number++) {
      const day=current.month+'-'+String(number).padStart(2,'0'),cell=data.categories[current.category.id].days[day]||{normal:[],gold:[]},future=day>cutData.today(),state=cell.gold.length||cell.normal.length?'earned':future?'future':'none';
      const tile=viewTemplates.clone(state==='earned'?'category-calendar-earned':'category-calendar-empty');tile.dataset.day=day;tile.dataset.state=state;tile.dataset.today=String(day===dayGemRecords.civilDay());
      tile.setAttribute('aria-label',day+': '+gemUI.describe(cell,future));
      viewTemplates.hook(tile,'day').textContent=number;viewTemplates.hook(tile,'gems').replaceWith(gemUI.lanes(cell,future));
      if(state==='earned'){tile.type='button';tile.onclick=()=>showOrigin(panel,tile,day,cell);}grid.append(tile);
    }
    panel.append(layout);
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
    if(!rows.length)panel.append(viewTemplates.clone('category-notes-empty'));
    const list=viewTemplates.clone('category-notes');panel.append(list);
    for(const record of rows){
      const row=viewTemplates.clone('category-note'),h=name=>viewTemplates.hook(row,name);row.dataset.recordId=record.id;
      h('title').textContent=record.title;h('type').textContent=record.noteType;
      h('edit').replaceWith(button('Editar','Pencil',()=>noteForm(current,record,refresh)));h('delete').replaceWith(button('Eliminar','Trash2',()=>cutUI.confirm('Eliminar nota',record.title,async()=>{await categoryRepository.remove('note',current.category.id,record.id);await refresh();})));
      if(record.body)h('body').textContent=record.body;else h('body').remove();
      if(record.noteType==='Enlace'){
        if(Object.hasOwn(record,'url'))h('url').textContent=record.url;else h('url').remove();
        const valid=noteLinks.read(record),open=h('open');
        if(valid){open.href=noteLinks.href(valid);open.onclick=e=>{try{const checked=noteLinks.read(record);if(!checked)throw new Error('URL inválida');open.href=noteLinks.href(checked);}catch(problem){e.preventDefault();error(row,problem);}};h('invalid').remove();}
        else open.remove();
      }else for(const name of ['url','open','invalid'])h(name).remove();
      list.append(row);
    }
  }
  async function renderPanel(current) {
    if(!current.root.isConnected)return;
    const active=tab;
    closeOrigin(false);const panel=viewTemplates.clone('category-panel');panel.setAttribute('aria-labelledby','category-tab-'+tab);current.panel.replaceWith(panel);current.panel=panel;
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
    closeOrigin(false);const parsed=splitMarkdown(markdown),root=viewTemplates.clone('category-page'),h=name=>viewTemplates.hook(root,name);host.replaceChildren(root);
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
    const index=catalog.categories.findIndex(c=>c.id===category.id);
    const previous=button('Categoría anterior','ChevronLeft',()=>openCategory(catalog.categories[index-1],tab)),next=button('Categoría siguiente','ChevronRight',()=>openCategory(catalog.categories[index+1],tab));previous.disabled=index===0;next.disabled=index===catalog.categories.length-1;
    const chooser=h('chooser');for(const item of catalog.categories){const option=viewTemplates.clone('category-option');option.textContent=item.id+'. '+item.name.toUpperCase();option.value=item.id;chooser.append(option);}chooser.value=category.id;chooser.onchange=()=>{const item=catalog.categories.find(c=>c.id===chooser.value);if(item&&item.id!==category.id)openCategory(item,tab);};h('previous').replaceWith(previous);h('next').replaceWith(next);components.picker(chooser,true);
    const normal=total(null),gold=total(null,true),menu=button('Menú','Menu',()=>toolsDrawer.open(menu));menu.dataset.toolsTrigger='';menu.setAttribute('aria-haspopup','dialog');menu.setAttribute('aria-controls','tools-drawer');menu.setAttribute('aria-expanded','false');
    normal.setAttribute('aria-label','Normales acumuladas de la categoría');gold.setAttribute('aria-label','Doradas acumuladas de la categoría');
    h('back').replaceWith(button('Volver al tablero','ArrowLeft',()=>appBack()));h('normal').replaceWith(normal);h('gold').replaceWith(gold);h('menu').replaceWith(menu);
    const hero=h('hero'),avatar=h('avatar'),score=h('score'),level=h('level'),nextScore=h('next-score'),meter=h('meter'),goalLabel=h('goal-label'),days=h('days');avatar.src=category.avatar;h('realm').textContent=realm.name;h('name').textContent=category.name;h('character').textContent=category.character;
    days.setAttribute('aria-label','Gemas del '+start+' al '+day);
    const calendar=button('Ver calendario','CalendarDays',()=>selectTab(current,'progreso'),'category-calendar-link');calendar.append(viewTemplates.clone('category-calendar-label'));h('calendar').replaceWith(calendar);
    const nav=h('tabs');
    tabs.forEach(([id,label,glyph],i)=>{const b=button(label,glyph,()=>selectTab(current,id)),text=viewTemplates.clone('category-tab-label');text.textContent=label;b.append(text);b.dataset.tab=id;b.id='category-tab-'+id;b.setAttribute('role','tab');b.setAttribute('aria-controls','category-panel');b.onkeydown=e=>{let target;if(e.key==='ArrowRight')target=(i+1)%tabs.length;if(e.key==='ArrowLeft')target=(i+tabs.length-1)%tabs.length;if(e.key==='Home')target=0;if(e.key==='End')target=tabs.length-1;if(target!==undefined){e.preventDefault();nav.children[target].click();nav.children[target].focus();}};nav.append(b);});
    current.panel=viewTemplates.clone('category-panel');h('panel').replaceWith(current.panel);
    current.updateHeader=async()=>{
      try{
        const {period,model}=await current.read();if(mounted!==current||!root.isConnected)return;
        const data=period(start,day).categories[category.id];avatar.src=category.avatar;
        const number=new Intl.NumberFormat('en-US');
        viewTemplates.hook(normal,'value').textContent=number.format(model.totals.normal);viewTemplates.hook(gold,'value').textContent=number.format(model.totals.gold);
        score.textContent='Category Score '+number.format(model.totals.score);level.textContent='Nivel '+model.level;
        const goal=model.requirements.find(item=>item.kind==='score');nextScore.hidden=!goal;
        if(goal){meter.max=Math.max(1,goal.value);meter.value=goal.value===0?1:Math.min(goal.current,goal.value);meter.setAttribute('aria-label','Category Score para nivel '+model.next.level);goalLabel.textContent='Nivel '+model.next.level+' · '+number.format(goal.current)+' / '+number.format(goal.value)+' score';}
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

