'use strict';
window.cutForge=(()=>{
  const {n,button,icon,field,categories,dialog,submit,close,confirm,showError,group,heading}=cutUI;
  const {list,find,save,store,remove,reorder}=cutData;
  const sections={
    blocks:['Bloques','cutBlock','PanelsTopLeft'],trackers:['Trackers','cutTracker','Activity'],
    objectives:['Objetivos · recompensas',null,'Target'],evolution:['Character Evolution',null,'TrendingUp'],
    template:['Universal Evolution Template',null,'Layers'],tree:['Development Tree Manager',null,'GitFork'],
    wins:['Wins Manager',null,'Trophy'],celebrations:['Celebrations',null,'PartyPopper'],gems:['Gemas · umbrales','cutCategory','Gem']
  };
  const href=(section,id)=>'#/forge/'+section+(id?'/'+encodeURIComponent(id):'');
  const route=()=>location.hash.split('?')[0].split('/').slice(2);
  const isRoute=()=>Boolean(location.hash.startsWith('#/forge/')&&sections[route()[0]]);
  const options=values=>values.map(v=>[v,v]);
  async function saved(kind,data,back){await save(kind,data);close();await back();return false;}
  function ruleEditor(row,source,rows,refresh){
    const form=dialog(row.id?'Editar recompensa':'Añadir recompensa',{nested:true,glyph:'Gift'});
    form.classList.add('forge-editor');
    const {type,id}=source,tracker=type==='tracker'?find(rows,'cutTracker',id):find(rows,'cutTracker',find(rows,'cutAction',id)?.trackerId);
    const choices=type==='tracker'
      ?tracker?.mode==='expense'?[['confirmed','Registro completo']]
       :tracker?.mode==='boolean'?[['checked','Cumplimiento']]
       :['number','event'].includes(tracker?.mode)?[['threshold','Umbral'],['units','Por unidad registrada']]:[]
      :tracker?.mode==='time'?[['bedtime','Hora de inicio de sueño anterior a…'],['checked','Cumplimiento']]
      :[['checked','Cumplimiento']];
    if(row.condition==='none')choices.unshift(['none','Sin evaluación']);
    viewTemplates.place(form, "cut-forge-rule-editor-content-append", "append", viewTemplates.node("cut-forge-rule-editor-cut-context", { text: source.name }));
    const award=components.award(form,'Recompensa',{...row,categoryId:row.categoryId||source.categoryId}),category=award.cat;
    const active=field(form,'Activa','checkbox',row.active??true);
    const evaluation=group(form,'Evaluación',{columns:2});
    const condition=field(evaluation,'Condición','select',choices.some(([v])=>v===row.condition)?row.condition:choices[0]?.[0],choices);
    if(choices.length<=1)condition.parentElement.hidden=true;
    const comparator=field(evaluation,'Operador','select',row.operator||(type==='tracker'&&tracker?.nature==='negative'?'<=':'>='),options(['<','<=','=','>=','>']));
    const target=field(evaluation,'Umbral','number',row.target??0);
    const limit=row.condition==='bedtime'?row.target:1410;
    const cutoff=field(evaluation,'Límite local de sueño','time',String(Math.floor(limit/60)).padStart(2,'0')+':'+String(limit%60).padStart(2,'0'));
    const timing=field(evaluation,'Momento','select',row.timing==='manual'?'immediate':row.timing||'immediate',[['immediate','Inmediato'],['close','Cierre'],['next','Día siguiente']]);
    const splitOption=viewTemplates.node("cut-forge-rule-editor-split-option");splitOption.value='split';
    if(type==='tracker'){
      viewTemplates.place(timing, "cut-forge-rule-editor-content-append-2", "append", splitOption);
      if(row.timing==='split'||!row.id&&cutData.splitSide(tracker,comparator.value))timing.value='split';
      timing.dispatchEvent(new Event('change'));
    }
    const {points,read}=award,cap=field(form,'Tope de Momentum','number',row.cap??0),hasFixedCap=Boolean(row.id&&row.condition!=='units'&&row.cap!==row.points);
    const criterion=field(form,'Motivo (opcional)','textarea',row.criterion);
    function sync(){
      const isUnits=condition.value==='units',threshold=condition.value==='threshold',bedtime=condition.value==='bedtime';
      comparator.parentElement.hidden=target.parentElement.hidden=!threshold;
      cutoff.parentElement.hidden=!bedtime;cutoff.required=bedtime;
      timing.parentElement.hidden=type==='block'||type==='objective'||bedtime;
      cap.parentElement.hidden=cap.disabled=!isUnits&&!hasFixedCap;
      target.disabled=!threshold;
      evaluation.hidden=[condition,comparator,target,cutoff,timing].every(control=>control.parentElement.hidden);
      splitOption.disabled=!(type==='tracker'&&threshold&&cutData.splitSide(tracker,comparator.value));
      if(splitOption.disabled&&timing.value==='split'){timing.value='close';timing.dispatchEvent(new Event('change'));}
      if(!row.id&&isUnits&&cap.valueAsNumber<points.valueAsNumber)cap.value=points.value;
    }
    condition.onchange=points.onchange=comparator.onchange=sync;sync();
    submit(form,'Guardar recompensa',async()=>{
      const [hour,minute]=cutoff.value.split(':').map(Number);
      await save('cutRule',{...row,...read(),sourceType:type,sourceId:id,label:row.label||source.name,categoryId:category.value,
        criterion:criterion.value,condition:condition.value,operator:condition.value==='threshold'?comparator.value:'=',
        target:condition.value==='bedtime'?hour*60+minute:condition.value==='threshold'?target.valueAsNumber:0,
        timing:type==='block'?'manual':type==='objective'?'immediate':condition.value==='bedtime'?'next':timing.value,
        cap:cap.disabled?points.valueAsNumber:cap.valueAsNumber,active:active.checked});
      await refresh();
    });
  }
  function rewards(host,initial,source){
    const section=viewTemplates.node("cut-forge-rewards-section");viewTemplates.place(host, "cut-forge-rewards-content-append", "append", section);
    const refresh=async()=>draw(await store.readAll());
    function draw(rows){
      section.replaceChildren();
      const tracker=source.type==='tracker'?find(rows,'cutTracker',source.id):null;
      const add=!tracker||!['food','time','description'].includes(tracker.mode);
      heading(section,'Reglas y recompensas',add?button('Añadir recompensa',()=>ruleEditor({},source,rows,refresh),'Plus'):null);
      const rules=list(rows,'cutRule').filter(r=>r.sourceType===source.type&&r.sourceId===source.id);
      if(!rules.length)viewTemplates.place(section, "cut-forge-rewards-section-append", "append", viewTemplates.node("cut-forge-draw-cut-context", { text: add?'Sin recompensas configuradas.':'Este tipo conserva su registro sin evaluación propia.' }));
      for(const rule of rules){
        const line=viewTemplates.node("cut-forge-draw-line"),label=categories().find(([id])=>id===rule.categoryId)?.[1]||rule.categoryId;
        const edit=button(label,()=>ruleEditor(rule,source,rows,refresh));
        viewTemplates.place(edit, "cut-forge-draw-content-replace-children", "replaceChildren", components.avatar(rule.categoryId),viewTemplates.node("cut-forge-draw-span", { text: label }));
        if(!rule.active)viewTemplates.place(edit, "cut-forge-draw-content-append", "append", viewTemplates.node("cut-forge-draw-cut-context-2"));
        cutUI.reward(edit,{...rule,categoryId:null},true);
        viewTemplates.place(line, "cut-forge-draw-line-append", "append", edit,button('Eliminar recompensa',()=>confirm('Eliminar recompensa',label,async()=>{await remove('cutRule',rule.id);await refresh();}),'Trash2'));
        viewTemplates.place(section, "cut-forge-rewards-section-append-2", "append", line);
      }
    }
    draw(initial);
  }
  function trackerEditor(row,rows,refresh){
    const form=dialog(row.id?'Editar '+row.name:'Nuevo tracker',{glyph:row.icon||'Activity'});
    const name=field(form,'Nombre','textarea',row.name);name.required=true;
    form.classList.add('forge-editor');
    const visual=group(form,null,{columns:2}),pick=cutUI.iconPicker(visual,row.icon||'Activity');
    const nature=field(visual,'Grupo','select',row.nature||'positive',[['positive','Ally'],['negative','Enemy']]);
    const measure=group(form,'Registro',{columns:2});
    const specialized=['food','expense'].includes(row.mode);
    const mode=specialized?null:field(measure,'Tipo','select',row.mode||'number',[['number','Numérico'],['boolean','Sí/No'],['event','Eventos'],['time','Hora de sueño'],['description','Descriptivo']]);
    if(specialized)viewTemplates.place(measure, "cut-forge-tracker-editor-content-append", "append", viewTemplates.node("cut-forge-tracker-editor-cut-context", { text: 'Registro especializado: '+(row.mode==='food'?'Food Log':'Expenses') }));
    const modeValue=()=>mode?.value||row.mode;
    const cat=field(measure,'Categoría','select',row.categoryId||'01',categories());
    const step=field(measure,'Incremento','number',row.step||1),unit=field(measure,'Unidad','text',row.unit);step.min='0.000001';
    const sync=()=>{step.disabled=step.parentElement.hidden=unit.parentElement.hidden=!['number','event'].includes(modeValue());};if(mode)mode.onchange=sync;sync();
    if(mode&&row.id&&rows.some(r=>r.kind==='cutTrackerDay'&&r.id===row.id||r.kind==='cutEvent'&&r.trackerId===row.id))mode.disabled=true;
    if(row.id)rewards(form,rows,{type:'tracker',id:row.id,name:row.name,categoryId:row.categoryId});
    submit(form,'Guardar tracker',()=>saved('cutTracker',{...row,name:name.value.trim(),icon:pick(),mode:modeValue(),nature:nature.value,categoryId:cat.value,step:step.disabled?(row.step||1):step.valueAsNumber,unit:unit.value,order:row.order??Math.max(0,...list(rows,'cutTracker').map(r=>r.order))+1},refresh));
  }
  function gem(row,refresh){
    const form=dialog('Umbral de gema normal',{glyph:'Gem'});viewTemplates.place(form, "cut-forge-gem-content-append", "append", viewTemplates.node("cut-forge-gem-strong", { text: categories().find(c=>c[0]===row.id)?.[1] }));const threshold=field(form,'Balance de gema normal','number',row.threshold);
    submit(form,'Guardar umbral',()=>saved('cutCategory',{...row,threshold:threshold.valueAsNumber},refresh));
  }
  const developmentRoutes={
    evolution:(id,refresh)=>developmentUI.evolutionEditor(id,refresh),
    tree:id=>developmentUI.treeManager(id,true),
    wins:id=>developmentUI.winsManager(id),
    celebrations:(id,refresh)=>developmentUI.evolutionEditor(id,refresh,{celebrationOnly:true})
  };
  async function mount(host){
    const [section,entry]=route(),[title,kind,glyph]=sections[section],params=new URLSearchParams(location.hash.split('?')[1]);
    const root=viewTemplates.node("cut-forge-mount-root"),bar=viewTemplates.node("cut-forge-mount-bar"),panel=viewTemplates.node("cut-forge-mount-panel");
    viewTemplates.place(bar, "cut-forge-mount-bar-append", "append", button('Volver',back,'ArrowLeft'),icon(glyph),viewTemplates.node("cut-forge-mount-h1", { text: title }),button('Menú',e=>toolsDrawer.open(e.currentTarget),'Menu'));
    viewTemplates.place(root, "cut-forge-mount-root-append", "append", bar,panel);viewTemplates.place(host, "cut-forge-mount-content-replace-children", "replaceChildren", root);
    async function refresh(){
      const rows=await store.readAll();if(!root.isConnected)return rows;
      panel.replaceChildren();bar.querySelector('.cut-manager-add')?.remove();
      const show=(name,open)=>{const line=viewTemplates.node("cut-forge-show-line"),b=button(name,open);b.className='cut-manager-title';viewTemplates.place(line, "cut-forge-show-line-append", "append", b);viewTemplates.place(panel, "cut-forge-mount-panel-append", "append", line);return line;};
      if(section==='objectives'){
        for(const [id,name] of dailyPlan.slots){
          const line=show(name,()=>dailyPlanUI.editDefaults(id,rows,refresh)),title=line.firstChild;
          line.classList.add('ui-block-item','cut-objective-manager-row');
          line.style.setProperty('--block-ink','var(--color-accent)');
          const rules=scoreEngine.activeRules(rows,cutData.today(),'objective',id);
          const summary=viewTemplates.node("cut-forge-refresh-summary");
          for(const rule of rules)cutUI.reward(summary,rule,true);
          title.prepend(icon('Target'));viewTemplates.place(title, "cut-forge-refresh-content-append", "append", summary,icon('ChevronRight'));
        }
        return rows;
      }
      if(section==='template'){
        show('Editar plantilla universal',()=>developmentUI.templateEditor(refresh));
        return rows;
      }
      if(['tree','wins','celebrations'].includes(section)){
        for(const [id,name] of categories()){
          const line=show(name,()=>developmentRoutes[section](id,refresh));line.firstChild.prepend(components.avatar(id));
        }
        return rows;
      }
      if(section==='evolution'){
        const history=scoreEngine.timeline(rows);
        const next=categories().map(([id,name])=>({id,name,model:characterEvolution.progress(rows,id,history)}));
        const left=m=>m.next?m.requirements.filter(r=>!r.done).length:Infinity;
        for(const {id,name,model} of next.sort((a,b)=>left(a.model)-left(b.model))){
          const line=show(name,()=>developmentRoutes.evolution(id,refresh)),title=line.firstChild;
          const copy=viewTemplates.node("cut-forge-refresh-copy");viewTemplates.place(copy, "cut-forge-refresh-copy-append", "append", viewTemplates.node("cut-forge-refresh-strong", { text: name+' · Nivel '+model.level }),viewTemplates.node("cut-forge-refresh-small", { text: characterEvolution.missing(model) }));
          viewTemplates.place(title, "cut-forge-refresh-content-replace-children", "replaceChildren", components.avatar(id),copy);
        }
        return rows;
      }
      const items=list(rows,kind);
      const edit=row=>section==='blocks'?blockEditor.open(root,row,rows,refresh):section==='trackers'?trackerEditor(row,rows,refresh):gem(row,refresh);
      if(section!=='gems'){
        const label={blocks:'Nuevo bloque',trackers:'Nuevo tracker'}[section];
        const add=button(label,()=>edit({}),'Plus');add.classList.add('cut-manager-add');bar.lastChild.before(add);
      }
      for(const row of items){
        const line=show(row.name||categories().find(c=>c[0]===row.id)?.[1]||row.id,()=>edit(row));
        if(section==='blocks'||section==='trackers'){
          const title=line.firstChild;
          if(section==='blocks'){
            line.style.setProperty('--block-ink',row.color);line.classList.add('ui-block-item');
            const actions=list(rows,'cutAction').filter(a=>a.blockId===row.id),count=actions.filter(a=>a.enabled!==false).length;line.dataset.enabled=String(row.enabled!==false);
            viewTemplates.place(title, "cut-forge-refresh-content-append-2", "append", viewTemplates.node("cut-forge-refresh-small-2", { text: (row.enabled===false?'Inactivo · ':'')+count+'/'+actions.length+' activas' }));
          }
          title.prepend(icon(row.icon));if(section==='blocks'){const toggle=button((row.enabled===false?'Activar ':'Desactivar ')+row.name,async()=>{await scoreEngine.changeConfiguration(all=>{const live=cutData.find(all,'cutBlock',row.id);if(!live)throw Error('Bloque no disponible');return {put:[{...live,enabled:live.enabled===false}]};});await refresh();},row.enabled===false?'Circle':'CheckCircle');toggle.classList.add('ui-enable-toggle');toggle.setAttribute('aria-pressed',String(row.enabled!==false));line.append(toggle);}
        }
        if(section==='gems'){line.firstChild.prepend(components.avatar(row.id));viewTemplates.place(line, "cut-forge-refresh-content-append-3", "append", viewTemplates.node("cut-forge-refresh-small-3", { text: 'Umbral '+row.threshold }));continue;}
        line.append(button('Eliminar '+row.name,()=>section==='blocks'?blockEditor.erase(panel,row,rows,refresh):confirm('Eliminar '+row.name,'Se retira de la configuración vigente.',async()=>{
          await remove(kind,row.id);
          close();await refresh();return false;
        }),'Trash2'));
        sortableRows.attach(line,{id:row.id,group:section,label:row.name,move:async(id,after,target)=>{
          await reorder(kind,row.id,id,after);
          sortableRows.moveElement(line,target,after);
        },onError:e=>showError(panel,e)});
      }
      if(!items.length)viewTemplates.place(panel, "cut-forge-mount-panel-append-2", "append", viewTemplates.node("cut-forge-refresh-p"));
      return rows;
    }
    const rows=await refresh(),row=entry&&find(rows,kind,entry);
    if(row&&section==='blocks')blockEditor.open(root,row,rows,refresh,params.get('action'),back);
    if(row&&section==='trackers')trackerEditor(row,rows,refresh);
    if(entry&&section==='objectives'&&dailyPlan.identity(entry))dailyPlanUI.editDefaults(entry,rows,refresh);
    if(entry&&developmentRoutes[section]&&cutData.validCategory(entry))developmentRoutes[section](entry,refresh);
  }
  function back(){
    if(!isRoute())return false;
    if(close()||blockEditor.leave())return true;
    const from=new URLSearchParams(location.hash.split('?')[1]).get('from');
    location.hash=from==='home'?'/':/^\/board\/R0[1-5]\/\d{2}(\?(?:day=\d{4}-\d{2}-\d{2}&)?tab=acciones)?$/.test(from||'')?from:'/forge';
    return true;
  }
  return {mount,back,isRoute,href};
})();
