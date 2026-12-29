'use strict';
window.extraTools=(()=>{
  const {n,button,icon,field,categories,dialog,submit,confirm,heading}=cutUI;
  const {store,find,list,key,today,validDay,require}=cutData;
  let origin='#/';
  const route=()=>location.hash.split('?')[0];
  const isRoute=()=>['#/backlog','#/gem-hunting'].includes(route());
  function open(name){origin=location.hash||'#/';location.hash='/'+name;}
  function back(){if(!isRoute())return false;location.hash=origin;return true;}
  async function manualGold(day,data){
    require(validDay(day)&&day<=today(),'Fecha de gema inválida');
    return scoreEngine.mutate(day,()=>store.change(rows=>{
      const id=data.id||crypto.randomUUID(),old=find(rows,'cutManualGold',id);
      require(!old||old.day===day,'La corrección debe usar la fecha original');
      const row={...old,...data,id,key:key('cutManualGold',id),kind:'cutManualGold',day,at:old?.at||new Date().toISOString()};
      cutData.validateRecord(row,rows);return {put:[row],result:row};
    }),{undo:Boolean(data.id),categoryFeedback:true});
  }
  function goldEditor(day=today(),categoryId='',record=null,notify=()=>{}){
    const form=dialog(record?'Corregir gema dorada':'Conceder gema dorada',{glyph:'Gem'});
    const cat=field(form,'Categoría','select',record?.categoryId||categoryId||'01',categories());
    const reason=field(form,'Motivo','textarea',record?.reason);reason.required=true;
    submit(form,record?'Guardar corrección':'Conceder gema',async()=>{
      await manualGold(day,{id:record?.id,categoryId:cat.value,reason:reason.value.trim()});notify();
    });
  }
  function goldHistory(rows,categoryId,history=scoreEngine.timeline(rows)){
    return [...history.days].reverse().flatMap(date=>history.result(date).categories[categoryId].origins.filter(r=>r.gem==='gold')
      .map(item=>({...item,occurrence:scoreEngine.goldTime(rows,item)}))
      .sort((a,b)=>(b.occurrence?.local||'').localeCompare(a.occurrence?.local||'')||a.id.localeCompare(b.id)));
  }
  function goldenLegacy(host,rows,categoryId,day,notify,history){
    const section=viewTemplates.node("extra-tools-golden-legacy-section"),bar=viewTemplates.node("extra-tools-golden-legacy-bar");
    viewTemplates.place(bar, "extra-tools-golden-legacy-bar-append", "append", icon('Gem'),viewTemplates.node("extra-tools-golden-legacy-h2"),button('Conceder dorada',()=>goldEditor(day,categoryId,null,notify),'Plus'));viewTemplates.place(section, "extra-tools-golden-legacy-section-append", "append", bar);
    const items=goldHistory(rows,categoryId,history);
    for(const item of items){
      const row=viewTemplates.node("extra-tools-golden-legacy-row");
      const gem=icon('Gem');gem.classList.add('six-gold');
      const detail=viewTemplates.node("extra-tools-golden-legacy-detail"),when=item.day+' · '+(item.occurrence?.local.slice(11,16)||'Hora no registrada');
      viewTemplates.place(detail, "extra-tools-golden-legacy-detail-append", "append", viewTemplates.node("extra-tools-golden-legacy-strong", { text: item.description }),viewTemplates.node("extra-tools-golden-legacy-small", { text: when+' · '+(item.sourceName||item.sourceKind) }));
      viewTemplates.place(row, "extra-tools-golden-legacy-row-append", "append", gem,detail);
      const manual=find(rows,'cutManualGold',item.id);
      if(manual){
        viewTemplates.place(row, "extra-tools-golden-legacy-row-append-2", "append", button('Corregir dorada',()=>goldEditor(item.day,categoryId,manual,notify),'Pencil'),button('Retirar dorada',()=>confirm('Retirar gema dorada',item.description,async()=>{await manualGold(item.day,{id:manual.id,withdrawn:true});notify();},'Retirar'),'Trash2'));
      }
      viewTemplates.place(section, "extra-tools-golden-legacy-section-append-2", "append", row);
    }
    if(!items.length)viewTemplates.place(section, "extra-tools-golden-legacy-section-append-3", "append", viewTemplates.node("extra-tools-golden-legacy-six-muted"));
    viewTemplates.place(host, "extra-tools-golden-legacy-content-append", "append", section);
  }
  const opportunities=scoreInsights.forecast;
  function normalStatus(category,result,threshold){
    const balance=result.categories[category];
    const missing=Math.max(0,dailyEngine.add(threshold,-balance.net));
    return {balance,threshold,missing,label:balance.normal?'Normal obtenida':missing===1?'Falta 1 punto':'Faltan '+missing+' puntos'};
  }
  function opportunityList(host,result){
    if(!result.length){viewTemplates.place(host, "extra-tools-opportunity-list-content-append", "append", viewTemplates.node("extra-tools-opportunity-list-six-muted"));return;}
    const path=result.find(r=>r.path)?.path;if(path)viewTemplates.place(host, "extra-tools-opportunity-list-content-append-2", "append", viewTemplates.node("extra-tools-opportunity-list-ui-forecast", { text: 'Ruta posible · '+path }));
    for(const [deferred,title] of [[false,'Disponibles'],[true,'Diferidas']]){
      const entries=result.filter(r=>r.deferred===deferred);
      if(!entries.length)continue;
      viewTemplates.place(host, "extra-tools-opportunity-list-content-append-3", "append", viewTemplates.node("extra-tools-opportunity-list-cut-opportunity-group", { text: title }));
      for(const rule of entries){
        const row=viewTemplates.node("extra-tools-opportunity-list-row", { className: 'six-line cut-opportunity'+(rule.risk?' ui-risk':'') }),text=viewTemplates.node("extra-tools-opportunity-list-text");
        viewTemplates.place(text, "extra-tools-opportunity-list-text-append", "append", viewTemplates.node("extra-tools-opportunity-list-strong", { text: rule.label }));
        if(rule.availability)viewTemplates.place(text, "extra-tools-opportunity-list-text-append-2", "append", viewTemplates.node("extra-tools-opportunity-list-small", { text: rule.availability }));
        viewTemplates.place(row, "extra-tools-opportunity-list-row-append", "append", text);
        cutUI.reward(row,{...rule,points:Math.min(rule.points,rule.remaining??rule.cap??rule.points)});
        viewTemplates.place(host, "extra-tools-opportunity-list-content-append-4", "append", row);
      }
    }
  }
  function hunting(host,rows,day){
    const result=scoreEngine.resultFor(rows,day),grouped=new Map(),catalog=scoreEngine.catalog();
    for(const opportunity of opportunities(rows,day,null,result)){
      if(!grouped.has(opportunity.categoryId))grouped.set(opportunity.categoryId,[]);
      grouped.get(opportunity.categoryId).push(opportunity);
    }
    const header=heading(host,'Jornada · '+day),summary=viewTemplates.node("extra-tools-hunting-summary");
    summary.textContent='Proyección si se cumplen las condiciones. Los resultados diferidos pueden cambiar. ◆ Normal · '+result.normalGems+' / '+catalog.categories.length+' normales · '+result.goldenGems+' doradas';
    header.after(summary);
    for(const category of catalog.categories){
      const status=normalStatus(category.id,result,find(rows,'cutCategory',category.id)?.threshold??5);
      const entries=grouped.get(category.id)||[],section=viewTemplates.node("extra-tools-hunting-section"),bar=viewTemplates.node("extra-tools-hunting-bar");
      section.dataset.categoryId=category.id;
      const avatar=viewTemplates.node("extra-tools-hunting-avatar");avatar.src=category.avatar;
      const text=viewTemplates.node("extra-tools-hunting-text");viewTemplates.place(text, "extra-tools-hunting-text-append", "append", viewTemplates.node("extra-tools-hunting-strong", { text: category.id+' · '+category.name }),
        viewTemplates.node("extra-tools-hunting-small", { text: 'Neto '+status.balance.net+' / '+status.threshold+' · '+status.label }));
      viewTemplates.place(bar, "extra-tools-hunting-bar-append", "append", avatar,text,viewTemplates.node("extra-tools-hunting-cut-hunt-count", { text: String(entries.filter(x=>!x.risk).length) }),icon('ChevronDown'));
      const body=viewTemplates.node("extra-tools-hunting-body");viewTemplates.place(body, "extra-tools-hunting-body-append", "append", button('Explicar resultados',()=>scoreInsights.show(day,category.id)));opportunityList(body,entries);
      viewTemplates.place(section, "extra-tools-hunting-section-append", "append", bar,body);viewTemplates.place(host, "extra-tools-hunting-content-append", "append", section);
    }
  }
  function editBacklog(item,draw){
    const form=dialog(item?'Editar asunto':'Capturar asunto',{glyph:'Inbox'});
    const content=field(form,'Asunto o información','textarea',item?.text);content.required=true;
    submit(form,'Guardar',async()=>{
      await store.change(rows=>{
        const id=item?.id||crypto.randomUUID(),row={key:key('cutBacklog',id),kind:'cutBacklog',id,text:content.value.trim(),at:item?.at||new Date().toISOString()};
        cutData.validateRecord(row,rows);return {put:[row]};
      });
      await draw();
    });
  }
  function convert(item,rows,draw){
    const form=dialog('Procesar asunto',{glyph:'Inbox'});
    const kind=field(form,'Destino','select','note',[['note','Nota'],['task','Tarea estratégica'],['list','Elemento de lista']]);
    const category=field(form,'Categoría','select','01',categories());
    const target=field(form,'Lista','select' ,'',[['','Elige lista'],...rows.filter(r=>r.kind==='list'&&r.active).map(r=>[r.id,r.name])]);
    const sync=()=>{category.parentElement.hidden=kind.value==='list';target.parentElement.hidden=kind.value!=='list';target.required=false;};kind.onchange=sync;sync();
    submit(form,'Convertir',async()=>{
      await store.change(current=>{
        require(find(current,'cutBacklog',item.id),'El asunto ya se procesó');
        const at=item.at,content=item.text,label=content.split('\n')[0].slice(0,500);
        let row;
        if(kind.value==='list')require(target.value,'Elige una lista.');
        if(kind.value==='note')row={key:'note:'+item.id,kind:'note',id:item.id,categoryId:category.value,title:label,body:content===label?'':content,noteType:'Nota'};
        else if(kind.value==='task')row={key:'cutTask:'+item.id,kind:'cutTask',id:item.id,scope:'strategic',categoryId:category.value,name:label,description:content===label?'':content,day:null,done:false,order:Math.max(-1,...list(current,'cutTask').map(r=>r.order))+1,moves:[],rewards:[]};
        else{
          const listRecord=find(current,'list',target.value);require(listRecord?.active,'Lista no disponible');
          row={key:'list-entry:'+item.id,kind:'listEntry',id:item.id,listId:listRecord.id,title:label,body:content===label?'':content,order:Math.max(-1,...current.filter(r=>r.kind==='listEntry'&&r.listId===listRecord.id).map(r=>r.order))+1,active:true,createdAt:at,updatedAt:new Date().toISOString(),...(listRecord.mode==='checklist'?{done:false}:{})};
          listEngine.validateRecord(row,[...current,row]);
        }
        require(!current.some(r=>r.key===row.key),'El destino ya existe');
        return {put:[row],remove:[item.key]};
      });
      await draw();
    });
  }
  async function mount(host){
    const name=route()==='#/backlog'?'Backlog':'Gem Hunting',root=viewTemplates.node("extra-tools-mount-root"),bar=viewTemplates.node("extra-tools-mount-bar"),panel=viewTemplates.node("extra-tools-mount-panel");
    viewTemplates.place(bar, "extra-tools-mount-bar-append", "append", button('Volver',back,'ArrowLeft'),icon(name==='Backlog'?'Inbox':'Gem'),viewTemplates.node("extra-tools-mount-h1", { text: name }),button('Menú',e=>toolsDrawer.open(e.currentTarget),'Menu'));viewTemplates.place(root, "extra-tools-mount-root-append", "append", bar,panel);viewTemplates.place(host, "extra-tools-mount-content-replace-children", "replaceChildren", root);
    if(name==='Backlog')await listEngine.initialize();
    async function draw(){
      const rows=await store.readAll();if(!root.isConnected)return;
      const opened=[...panel.querySelectorAll('details[open][data-category-id]')].map(section=>section.dataset.categoryId);
      panel.replaceChildren();
      if(name==='Gem Hunting'){
        hunting(panel,rows,today());
        for(const id of opened){const section=panel.querySelector('[data-category-id="'+CSS.escape(id)+'"]');if(section)section.open=true;}
        return;
      }
      if(!bar.querySelector('.ui-plus'))bar.lastChild.before(button('Capturar asunto',()=>editBacklog(null,draw),'Plus'));
      const items=rows.filter(r=>r.kind==='cutBacklog').sort((a,b)=>a.at.localeCompare(b.at));
      for(const item of items){
        const line=viewTemplates.node("extra-tools-draw-line");viewTemplates.place(line, "extra-tools-draw-line-append", "append", viewTemplates.node("extra-tools-draw-span", { text: item.text }),button('Editar asunto',()=>editBacklog(item,draw),'Pencil'),
          button('Procesar asunto',()=>convert(item,rows,draw),'ArrowRight'),button('Eliminar asunto',()=>confirm('Eliminar asunto',item.text,async()=>{await store.change(()=>({remove:[item.key]}));await draw();}),'Trash2'));
        viewTemplates.place(panel, "extra-tools-mount-panel-append", "append", line);
      }
      if(!items.length)viewTemplates.place(panel, "extra-tools-mount-panel-append-2", "append", viewTemplates.node("extra-tools-draw-six-muted"));
    }
    await draw();
    if(name==='Gem Hunting')huntingView={root,draw};
  }
  let huntingView;
  window.addEventListener('gamify-daily-changed',()=>{
    if(huntingView?.root.isConnected)huntingView.draw().catch(error=>cutUI.showError(huntingView.root,error));
  });
  return {isRoute,open,back,mount,opportunities,opportunityList,normalStatus,manualGold,goldEditor,goldenLegacy,goldHistory};
})();
