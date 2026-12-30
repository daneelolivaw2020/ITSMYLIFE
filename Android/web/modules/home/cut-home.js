'use strict';
window.cutHome=(()=>{
  const {n,button,icon,field,categories,dialog,submit,close,confirm,reward,time,showError,run}=cutUI;
  const {store,list,find,fact,key,shift,today,values,applies}=cutData;
  let mount=null,taskToReveal=null;
  let logOrigin=null,logReturn=null;
  const isLogRoute=()=>/^#\/log\/(expenses|food-log)(?:\?|$)/.test(location.hash);
  const logHash=(id,day)=>'#/log/'+id+'?day='+encodeURIComponent(day);
  function logBack(){if(!isLogRoute())return false;logReturn=logOrigin;location.hash=logOrigin?.hash||'#/';return true;}
  function restoreLogOrigin(){if(!logReturn||isLogRoute()||location.hash!==logReturn.hash)return;const origin=logReturn;logReturn=null;requestAnimationFrame(()=>window.scrollTo(0,origin.scroll));}
  const roleTasks=['transformation','task1','task2'];
  const dividers=[['morning','Morning','Sun'],['afternoon','Afternoon','Moon'],['anytime','Anytime','Sparkles'],['done','Done','CircleCheck']];
  const localAction=(day,operation,options)=>scoreEngine.mutate(day,operation,options);
  function busy(control,job){
    return async e=>{
      if(control?.dataset.busy)return;
      if(control)control.dataset.busy='true';
      try{await job(e);}catch(error){showError(mount?.root||document.body,error);}
      finally{if(control)delete control.dataset.busy;}
    };
  }
  function subsection(id,title,glyph,color,done,total,purpose,help,settings){
    const section=viewTemplates.node("cut-home-subsection-section"),body=viewTemplates.node("cut-home-subsection-body");
    components.homeDisclosure(section,id);
    components.disclosure(section,{title,glyph,color,done,total,settings,help:()=>{
      if(id==='block-DA'||id.startsWith('block-')||id==='trackers'||id==='todo'){
        helpCenter.contextual(id==='block-DA'?'daily-actions':id.startsWith('block-')?'bloques':id==='todo'?'tareas':'trackers');
        return;
      }
      const form=dialog(title,{glyph:'CircleHelp'});viewTemplates.place(form, "cut-home-help-content-append", "append", viewTemplates.node("cut-home-help-p", { text: help }));
    }});
    if(purpose)viewTemplates.place(body, "cut-home-subsection-body-append", "append", viewTemplates.node("cut-home-subsection-cut-purpose", { text: purpose }));
    viewTemplates.place(section, "cut-home-subsection-section-append", "append", body);return {section,body};
  }
  function actionHelp(control,description){
    if(!description)return;
    let timer,start,handled=false;
    control.onpointerdown=e=>{handled=false;start=[e.clientX,e.clientY];timer=setTimeout(()=>{handled=true;cutUI.tooltip(control,description);},500);};
    control.onpointermove=e=>{if(start&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>12)clearTimeout(timer);};
    for(const type of ['pointerup','pointercancel','pointerleave'])control.addEventListener(type,()=>clearTimeout(timer));
    control.addEventListener('click',e=>{
      if(handled){e.preventDefault();e.stopImmediatePropagation();handled=false;}
    },true);
    control.onkeydown=e=>{if(e.key==='F2'){e.preventDefault();cutUI.tooltip(control,description);}};
    control.oncontextmenu=e=>e.preventDefault();
  }
  function blockSection(rows,block,day){
    const model=scoreEngine.blockView(rows,block,day),rules=scoreEngine.activeRules(rows,day,'block',block.id);
    const {section,body}=subsection('block-'+block.id,block.name,block.icon,block.color,model.completed,model.total,block.id==='DA'?'':block.purpose,
      block.help||'Toca una acción para marcarla. Mantén pulsado para consultar su descripción. Apply confirma el premio del bloque y Undo revierte la resolución.',
      ()=>{location.hash=cutForge.href('blocks',block.id)+'?from=home';});
    const tiles=viewTemplates.node("cut-home-block-section-tiles");
    for(const item of model.actions){
      const state=item.value===true?'done':item.value===false?'failed':'pending';
      const stateLabel={done:'Completada',failed:'Fallida',pending:'Pendiente'}[state];
      const tile=button(item.name+' · '+stateLabel,async()=>{
        if(item.deferred)return;
        await routineEngine.setValue(item.id,day,item.value===true?false:item.value===false?null:true);
      });
      tile.onclick=busy(tile,tile.onclick);
      tile.className='cut-tile';tile.dataset.key='action-'+item.id;tile.dataset.name=item.name;tile.dataset.done=String(item.done);tile.dataset.state=state;
      viewTemplates.place(tile, "cut-home-block-section-content-replace-children", "replaceChildren", viewTemplates.node("cut-home-block-section-cut-action-label", { text: item.name }));
      if(!item.deferred){
        const marker=icon({done:'Check',failed:'X',pending:'Circle'}[state]);marker.classList.add('cut-action-state');
        tile.prepend(marker);
      }
      for(const rule of scoreEngine.activeRules(rows,day,'action',item.id))reward(tile,rule);
      if(item.deferred){tile.disabled=true;if(!item.recorded)viewTemplates.place(tile, "cut-home-block-section-content-append", "append", viewTemplates.node("cut-home-block-section-small"));}
      actionHelp(tile,item.description);
      if(item.description)tile.setAttribute('aria-description','Mantén pulsado o usa F2 para consultar la descripción.');
      viewTemplates.place(tiles, "cut-home-block-section-tiles-append", "append", tile);
    }
    if(!model.actions.length)viewTemplates.place(tiles, "cut-home-block-section-tiles-append-2", "append", viewTemplates.node("cut-home-block-section-p"));
    viewTemplates.place(body, "cut-home-block-section-content-append-2", "append", tiles);
    if(model.conditions.length){
      const row=viewTemplates.node("cut-home-block-section-row");
      for(const cond of model.conditions){
        const checkbox=field(row,cond.label,'checkbox',cond.done);checkbox.disabled=model.state!=='pending'&&!model.automatic;
        checkbox.onchange=busy(checkbox,()=>routineEngine.setResolution(block.id,day,null,cond.id,checkbox.checked));
      }
      viewTemplates.place(body, "cut-home-block-section-content-append-3", "append", row);
    }
    if(block.id!=='DA'){
      const footer=viewTemplates.node("cut-home-block-section-footer"),label=viewTemplates.node("cut-home-block-section-label");
      if(rules.length)viewTemplates.place(label, "cut-home-block-section-label-append", "append", viewTemplates.node("cut-home-block-section-span"));
      for(const rule of rules)reward(label,rule);
      viewTemplates.place(footer, "cut-home-block-section-footer-append", "append", label);
      const controls=viewTemplates.node("cut-home-block-section-controls");
      if(model.state==='pending'||model.automatic){
        if(model.automatic)viewTemplates.place(controls, "cut-home-block-section-controls-append", "append", viewTemplates.node("cut-home-block-section-small-2", { text: model.state==='applied'?'Applied · automático':'Denied · automático' }));
        const m=rules.reduce((tot,r)=>dailyEngine.add(tot,Math.min(r.points,r.cap)),0),r=rules.reduce((tot,r)=>dailyEngine.add(tot,r.penalty),0);
        const apply=button(m?'Apply +'+m:'Apply'),deny=button(r?'Deny −'+r:'Deny');
        apply.className='cut-apply';deny.className='cut-deny';
        apply.onclick=busy(apply,()=>routineEngine.setResolution(block.id,day,'applied'));
        deny.onclick=busy(deny,()=>routineEngine.setResolution(block.id,day,'denied'));viewTemplates.place(controls, "cut-home-block-section-controls-append-2", "append", apply,deny);
      }else viewTemplates.place(controls, "cut-home-block-section-controls-append-3", "append", viewTemplates.node("cut-home-block-section-strong", { text: model.state==='applied'?'Applied':'Denied' }),button('Undo',busy(null,()=>routineEngine.setResolution(block.id,day,'pending'))));
      viewTemplates.place(footer, "cut-home-block-section-footer-append-2", "append", controls);viewTemplates.place(body, "cut-home-block-section-content-append-4", "append", footer);
    }
    return section;
  }
  function trackerEdit(tracker,day,record,options={}){
    const form=dialog(tracker.name,{glyph:tracker.icon,nested:options.nested});
    const type=tracker.mode==='boolean'?'select':tracker.mode==='time'?'datetime-local':tracker.mode==='description'?'textarea':'number';
    const value=field(form,'Valor',type,record.value===undefined?'':String(record.value),[['','Sin registro'],['true','Sí'],['false','No']]);
    value.required=false;
    if(type==='number'){
      value.inputMode='decimal';
      value.onfocus=()=>value.select();
      value.addEventListener('pointerup',()=>{if(value.valueAsNumber===0)value.select();});
      value.addEventListener('beforeinput',event=>{
        if(value.valueAsNumber!==0||!event.inputType?.startsWith('insert')||!/^\d+(?:[.,]\d+)?$/.test(event.data||''))return;
        event.preventDefault();
        value.value=event.data.replace(',','.');
      });
    }
    if(tracker.mode==='event')value.placeholder='Sin registro';
    const note=field(form,'Nota del día','textarea',record.record?.note);
    const actions=viewTemplates.node("cut-home-tracker-edit-actions");
    const fromHome=location.hash===''||location.hash==='#/';
    if(fromHome){
      viewTemplates.place(actions, "cut-home-tracker-edit-actions-append", "append", button('Consultar registro',()=>trackerLog(tracker.id,day,true),'NotebookPen'),
        button('Configurar en The Forge',()=>{location.hash=cutForge.href('trackers',tracker.id)+'?from=home';},'Settings'));
    }
    if(record.value!==undefined||record.record?.note){
      viewTemplates.place(actions, "cut-home-tracker-edit-actions-append-2", "append", button('Borrar registro',()=>confirm('Borrar registro',tracker.name,async()=>{
        await localAction(day,()=>tracker.mode==='event'?cutData.clearEventDay(tracker.id,day):
          cutData.writeTracker(tracker.id,day,{value:null,note:null}),{undo:true});
        close();close();await options.refresh?.();return false;
      }),'Trash2'));
    }
    if(actions.childElementCount)viewTemplates.place(form, "cut-home-tracker-edit-content-append", "append", actions);
    if(options.rules?.length){
      const list=viewTemplates.node("cut-home-tracker-edit-list");
      for(const rule of options.rules){
        if(rule.condition==='none')continue;
        const line=viewTemplates.node("cut-home-tracker-edit-line");
        const condition=rule.condition==='threshold'?rule.operator.replace('<=','≤').replace('>=','≥')+' '+rule.target:
          rule.condition==='units'?'Por unidad · tope '+rule.cap:'Al cumplir';
        const split=rule.timing==='split'?cutData.splitSide(tracker,rule.operator):null;
        const when=split==='minimum'?'Cumple ahora · incumple al cierre':split==='maximum'?'Exceso ahora · cumple al cierre':
          {immediate:'Inmediato',close:'Al cierre',next:'Día siguiente'}[rule.timing];
        viewTemplates.place(line, "cut-home-tracker-edit-line-append", "append", viewTemplates.node("cut-home-tracker-edit-span", { text: condition+(when?' · '+when:'') }));reward(line,rule,true);viewTemplates.place(list, "cut-home-tracker-edit-list-append", "append", line);
      }
      if(list.childElementCount)viewTemplates.place(form, "cut-home-tracker-edit-content-append-2", "append", list);
    }
    submit(form,'Guardar',async()=>{
      const data=value.value===''?null:type==='select'?value.value==='true':type==='number'?value.valueAsNumber:value.value.trim();
      const patch={note:note.value};
      if(tracker.mode!=='event'||data!==null)patch.value=data;
      await localAction(day,()=>cutData.writeTracker(tracker.id,day,patch),{undo:true});
      await options.refresh?.();
    });
    if(type==='number')value.focus();
  }
  function currency(value){return new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(value);}
  function logTotal(tracker,record){const count=record.activeEvents.length;return tracker.mode==='expense'?currency(record.value??0):count+' '+(count===1?'registro':'registros');}
  function eventEditor(tracker,day,event={},options={}){
    const form=dialog(event.id?'Editar '+tracker.name:'Registrar '+tracker.name,{glyph:tracker.icon,nested:options.nested});
    const layout=viewTemplates.fragment('record-editor-content'),hook=name=>viewTemplates.hook(layout,name);
    const total=hook('total');
    if(tracker.mode==='expense'&&options.record){
      const message=options.record.record?.confirmed?' · Confirmado':'';
      total.textContent='Total '+currency(options.record.value??0)+message;
    }else total.remove();
    if(options.quick)hook('quick').replaceWith(components.action('Ver registro completo',()=>trackerLog(tracker.id,day,true),'ClipboardList','neutral'));else hook('quick').remove();
    const mode=tracker.mode==='expense'?'Expense':tracker.mode==='food'?'Food':'Event';
    const clock=cutUI.bindField(hook('clock'),'Hora','time',event.id?event.time:day===today()?time():null);clock.required=tracker.mode!=='event';
    const description=hook('description'),desc=cutUI.bindField(description,description.dataset['label'+mode],'textarea',event.description);
    desc.required=tracker.mode!=='event';
    const amountField=hook('amount'),necessaryField=hook('necessary');
    const amount=tracker.mode==='food'?null:cutUI.bindField(amountField,amountField.dataset['label'+mode],'number',event.amount??(tracker.mode==='event'?tracker.step:''));
    if(!amount)amountField.remove();
    const necessary=tracker.mode==='expense'?cutUI.bindField(necessaryField,'Necessary','checkbox',event.necessary):null;
    if(!necessary)necessaryField.remove();
    const consecutive=!event.id&&['expense','food'].includes(tracker.mode);
    const saved=hook('saved');if(!consecutive)saved.remove();
    form.append(layout);
    submit(form,consecutive?'Guardar':'Guardar evento',async keep=>{
      saved.textContent='';
      await localAction(day,()=>cutData.writeEvent(tracker.id,day,{id:event.id,time:clock.value,description:desc.value||tracker.name,
        amount:amount?.valueAsNumber??0,necessary:necessary?.checked}),{undo:Boolean(event.id)});
      if(!keep){await options.refresh?.();return;}
      clock.value=day===today()?time():'';desc.value='';
      if(amount)amount.value='';if(necessary)necessary.checked=false;
      clock.focus();
      try{
        await options.refresh?.();
        if(total.isConnected)total.textContent='Total '+currency(values(await store.readAll(),tracker,day).value??0);
        saved.textContent='Registro guardado.';
      }catch(error){saved.textContent='Registro guardado. '+error.message;}
    },undefined,consecutive?{label:'Siguiente'}:null);
  }
  function logTSV(mode,day,events){
    const columns=mode==='expense'?['Fecha','Hora','Concepto','Importe MXN','Necessary']:['Fecha','Hora','Alimento y cantidad'];
    const table=events.filter(event=>event.day===day&&!event.voidedAt).map(event=>{
      const fields=[event.day,event.time,event.description];
      if(mode==='expense')fields.push(event.amount,event.necessary?'Sí':'No');
      return fields;
    });
    return [columns,...table].map(row=>row.map(value=>String(value??'').replace(/[\t\r\n\u2028\u2029]+/g,' ')).join('\t')).join('\n');
  }
  function eventTracker(body,tracker,day,record,refresh=null){
    const box=viewTemplates.node("cut-home-event-tracker-box"),heading=viewTemplates.node("cut-home-event-tracker-heading");
    const log=refresh&&['food','expense'].includes(tracker.mode);
    const addLabel=tracker.mode==='expense'?'Add Expense':tracker.mode==='food'?'Add Food':'Agregar evento';
    const add=()=>eventEditor(tracker,day,{}, {nested:Boolean(refresh),refresh,record});
    const history=()=>{location.hash='#/daily/history/'+encodeURIComponent(tracker.id)+'?'+new URLSearchParams({end:day,...(isLogRoute()?{from:logHash(tracker.id,day)}:{})});};
    const total=['food','expense'].includes(tracker.mode)?logTotal(tracker,record):record.value===undefined?'Sin registro':String(record.value);
    viewTemplates.place(heading, "cut-home-event-tracker-heading-append", "append", icon(tracker.icon),viewTemplates.node("cut-home-event-tracker-strong", { text: tracker.name }),viewTemplates.node("cut-home-event-tracker-span", { text: total }));viewTemplates.place(box, "cut-home-event-tracker-box-append", "append", heading);
    if(log){
      const {action}=components,tools=viewTemplates.node("cut-home-event-tracker-tools"),feedback=viewTemplates.node("cut-home-event-tracker-feedback");
      
      const copy=action('Copiar TSV',null,'Copy');
      copy.disabled=!record.events.some(event=>event.day===day&&!event.voidedAt);
      copy.onclick=busy(copy,async()=>{
        await cutUI.copyText(logTSV(tracker.mode,day,record.events));
        feedback.textContent='Copiado';
      });
      const exportData=action('Exportar todos los datos',run(tools,async()=>{
        await tabularExport.log(await store.readAll(),tracker.id);feedback.textContent='Exportación preparada';
      }),'Download');
      viewTemplates.place(tools, "cut-home-event-tracker-tools-append", "append", action(addLabel,add,'SquarePen','primary'),action('Ver historial',history,'ChartLine'),copy,exportData,feedback);
      viewTemplates.place(box, "cut-home-event-tracker-box-append-2", "append", tools);
    }
    for(const event of record.events){
      const row=viewTemplates.node("cut-home-event-tracker-row"),label=(event.time||'Sin hora registrada')+' · '+event.description;
      const edit=button(label,()=>eventEditor(tracker,day,event,{nested:Boolean(refresh),refresh,record}));edit.className='cut-event-name';viewTemplates.place(row, "cut-home-event-tracker-row-append", "append", edit);
      viewTemplates.place(row, "cut-home-event-tracker-row-append-2", "append", viewTemplates.node("cut-home-event-tracker-span-2", { text: tracker.mode==='food'?'Pending':tracker.mode==='expense'?'$'+event.amount:event.voidedAt?'Anulado':event.reversedAmount?String(cutData.eventAmount(event))+' de '+event.amount:String(event.amount) }));
      if(event.voidedAt){edit.disabled=true;viewTemplates.place(box, "cut-home-event-tracker-box-append-3", "append", row);continue;}
      if(tracker.mode==='expense'){
        const necessary=field(row,'Necessary','checkbox',event.necessary);
        necessary.onchange=busy(necessary,async()=>{await localAction(day,()=>cutData.writeEvent(tracker.id,day,{...event,necessary:necessary.checked}),{silent:true});await refresh?.();});
      }
      viewTemplates.place(row, "cut-home-event-tracker-row-append-3", "append", button('Eliminar evento',()=>confirm('Eliminar evento',label,async()=>{await localAction(day,()=>cutData.eraseEvent(event.id),{undo:true});await refresh?.();}),'X'));
      viewTemplates.place(box, "cut-home-event-tracker-box-append-4", "append", row);
    }
    if(tracker.mode==='event'&&record.legacyValue!==undefined)viewTemplates.place(box, "cut-home-event-tracker-box-append-5", "append", viewTemplates.node("cut-home-event-tracker-cut-context", { text: 'Registro Sí/No anterior · '+(record.legacyValue?'Sí':'No') }));
    if(tracker.mode==='event'&&record.record?.eventAdjustment!==undefined){
      viewTemplates.place(box, "cut-home-event-tracker-box-append-6", "append", viewTemplates.node("cut-home-event-tracker-cut-context-2", { text: 'Corrección manual · '+scoreUI.formatBalance(record.record.eventAdjustment) }));
    }
    if(tracker.mode==='event'&&refresh)viewTemplates.place(box, "cut-home-event-tracker-box-append-7", "append", button('Editar total',()=>trackerEdit(tracker,day,record,{nested:true,refresh})));
    if(refresh&&!log)viewTemplates.place(box, "cut-home-event-tracker-box-append-8", "append", button('Ver historial',history));
    if(!log)viewTemplates.place(box, "cut-home-event-tracker-box-append-9", "append", button(addLabel,add));
    if(tracker.mode==='expense'){
      const complete=field(box,record.events.length?'Confirmar registro completo':'Confirmar cero gastos','checkbox',record.record?.confirmed===true);
      complete.onchange=busy(complete,async()=>{await localAction(day,()=>cutData.writeTracker(tracker.id,day,{confirmed:complete.checked?true:null}),{undo:!complete.checked});await refresh?.();});
    }
    viewTemplates.place(body, "cut-home-event-tracker-content-append", "append", box);
  }
  async function trackerLog(id,initial=today(),nested=false){
    if(['expenses','food-log'].includes(id)){
      if(!isLogRoute())logOrigin={hash:location.hash||'#/',scroll:scrollY};
      while(cutUI.close()){}location.hash=logHash(id,initial);return;
    }
    return renderTrackerLog(id,initial,null,nested);
  }
  async function mountLog(main){
    const id=location.hash.split('?')[0].split('/')[2],day=new URLSearchParams(location.hash.split('?')[1]).get('day')||today();
    const page=viewTemplates.node("cut-home-mount-log-page"),body=viewTemplates.node("cut-home-mount-log-body");
    viewTemplates.place(page, "cut-home-mount-log-page-append", "append", components.pageHeader(id==='expenses'?'Expenses Log':'Food Log',id==='expenses'?'CircleDollarSign':'Utensils',logBack),body);viewTemplates.place(main, "cut-home-mount-log-content-replace-children", "replaceChildren", page);
    await renderTrackerLog(id,day,body);
  }
  async function renderTrackerLog(id,initial,full=null,nested=false){
    const all=await store.readAll();
    const lookup=(rows,day)=>find(scoreHistory.forDay(rows,day),'cutTracker',id);
    const tracker=lookup(all,initial)||find(all,'cutTracker',id);
    if(!tracker)return;
    const panel=full||dialog('Registro · '+tracker.name,{glyph:'NotebookPen',nested}),bar=viewTemplates.node("cut-home-render-tracker-log-bar"),body=viewTemplates.node("cut-home-render-tracker-log-body");
    let selected=initial;
    function select(day){selected=day;if(full)history.replaceState(null,'',logHash(id,day));draw();}
    viewTemplates.place(panel, "cut-home-render-tracker-log-content-append", "append", bar,body);
    const draw=async()=>{
      if(!cutData.validDay(selected)||selected>today()||!panel.isConnected)return;
      const day=selected;
      const rows=await store.readAll(),local=lookup(rows,day);
      if(selected!==day||!panel.isConnected)return;
      viewTemplates.place(bar, "cut-home-render-tracker-log-bar-replace-children", "replaceChildren", components.dateNavigator('Fecha',day,today(),select));
      body.replaceChildren();
      if(!local){viewTemplates.place(body, "cut-home-render-tracker-log-body-append", "append", viewTemplates.node("cut-home-draw-cut-context"));return;}
      const record=values(rows,local,day);
      if(['event','food','expense'].includes(local.mode)){
        eventTracker(body,local,day,record,draw);
        if(!record.events.length)viewTemplates.place(body, "cut-home-render-tracker-log-body-append-2", "append", viewTemplates.node("cut-home-draw-cut-context-2"));
        return;
      }
      const value=record.value;
      viewTemplates.place(body, "cut-home-render-tracker-log-body-append-3", "append", viewTemplates.node("cut-home-draw-p", { text: value===undefined?'Sin valor registrado':typeof value==='boolean'?value?'Sí':'No':String(value)+' '+(local.unit||'') }));
      if(record.record?.at)viewTemplates.place(body, "cut-home-render-tracker-log-body-append-4", "append", viewTemplates.node("cut-home-draw-cut-context-3", { text: new Intl.DateTimeFormat('es-MX',{timeZone:'America/Mexico_City',timeStyle:'short'}).format(new Date(record.record.at)) }));
      if(record.record?.note)viewTemplates.place(body, "cut-home-render-tracker-log-body-append-5", "append", viewTemplates.node("cut-home-draw-p-2", { text: record.record.note }));
      const tools=viewTemplates.node("cut-home-draw-tools");
      viewTemplates.place(tools, "cut-home-draw-tools-append", "append", button('Editar registro',()=>trackerEdit(local,day,record,{nested:true,refresh:draw}),'Pencil'),
        button('Ver historial',()=>{location.hash='#/daily/history/'+encodeURIComponent(id)+'?end='+day;},'ChartLine'));
      if(record.record)viewTemplates.place(tools, "cut-home-draw-tools-append-2", "append", button('Quitar registro',()=>confirm('Quitar registro',local.name,async()=>{
        await localAction(day,()=>cutData.writeTracker(id,day,{value:null,note:null}),{undo:true});await draw();
      }),'Trash2'));
      viewTemplates.place(body, "cut-home-render-tracker-log-body-append-6", "append", tools);
    };
    await draw();
  }
  function quickRecords(rows,day){
    const bar=viewTemplates.node("cut-home-quick-records-bar");
    bar.hidden=!displayPreferences.visible('trackers');
    for(const tracker of list(rows,'cutTracker').filter(row=>['food','expense'].includes(row.mode))){
      const record=values(rows,tracker,day),add=button(tracker.name,()=>eventEditor(tracker,day,{}, {record,quick:true}),tracker.icon);
      const label=viewTemplates.node("cut-home-quick-records-span");
      viewTemplates.hook(label,'name').textContent=tracker.name;
      viewTemplates.hook(label,'total').textContent=logTotal(tracker,record);
      viewTemplates.place(add, "cut-home-quick-records-content-append", "append", label);
      const group=viewTemplates.node("cut-home-quick-records-group");
      viewTemplates.place(group, "cut-home-quick-records-group-append", "append", add,button('Consultar registro de '+tracker.name,()=>trackerLog(tracker.id,day),'NotebookPen'));
      viewTemplates.place(bar, "cut-home-quick-records-bar-append", "append", group);
    }
    return bar;
  }
  function pressToEdit(control,edit){
    let pointer=null,timer,startX,startY,suppressClick=false;
    const clear=()=>{clearTimeout(timer);pointer=null;};
    control.onpointerdown=event=>{
      if(event.button!==0||!event.isPrimary)return;
      clear();suppressClick=false;pointer=event.pointerId;startX=event.clientX;startY=event.clientY;
      timer=setTimeout(()=>{suppressClick=true;clear();edit();},500);
    };
    control.onpointermove=event=>{
      if(pointer===event.pointerId&&Math.hypot(event.clientX-startX,event.clientY-startY)>9)clear();
    };
    for(const type of ['pointerup','pointercancel','pointerleave'])control.addEventListener(type,clear);
    control.oncontextmenu=event=>event.preventDefault();
    control.addEventListener('click',event=>{
      if(suppressClick){event.preventDefault();event.stopImmediatePropagation();suppressClick=false;}
    },true);
    control.onkeydown=event=>{
      if(event.key==='F2'){event.preventDefault();edit();}
    };
  }
  function trackerTile(rows,tracker,day){
    const state=values(rows,tracker,day),{value}=state;
    const rules=scoreEngine.activeRules(rows,day,'tracker',tracker.id);
    const goal=rules.find(rule=>rule.condition==='threshold');
    const units=rules.find(rule=>rule.condition==='units'&&rule.points>0);
    const incremental=['event','number'].includes(tracker.mode);
    const target=goal?.target??(units?units.cap/units.points:undefined);
    const hasValue=typeof value==='number';
    const fraction=incremental&&hasValue&&target!==undefined?(target===0?1:Math.min(1,value/target)):0;
    const result=goal&&hasValue?scoreEngine.check(goal.operator,value,goal.target):null;
    const side=goal?cutData.splitSide(tracker,goal.operator):null;
    const triggered=side==='minimum'&&result===true||side==='maximum'&&result===false||
      tracker.mode==='boolean'&&value===true;
    const tile=viewTemplates.node("cut-home-tracker-tile-tile");
    tile.dataset.tracker=tracker.id;tile.dataset.nature=tracker.nature;
    tile.dataset.intense=String(triggered);tile.dataset.recorded=String(value!==undefined);
    const edit=()=>trackerEdit(tracker,day,state,{rules});
    const label=button('Editar '+tracker.name,edit);
    label.className='tracker-name';label.textContent=tracker.name;
    const decrement=button('Reducir '+tracker.name,e=>localAction(day,()=>cutData.bumpTracker(tracker.id,day,-1),{undo:true}), 'Minus');
    decrement.onclick=busy(decrement,decrement.onclick);decrement.className='tracker-minus';
    decrement.hidden=!incremental;decrement.disabled=!hasValue||value===0;
    const center=button(incremental||tracker.mode==='boolean'?'Registrar '+tracker.name:'Abrir '+tracker.name);
    center.className='tracker-center';center.dataset.key='tracker-'+tracker.id;
    center.style.setProperty('--tracker-progress',fraction*100+'%');
    center.dataset.ring=String(incremental&&target!==undefined);
    const emblem=viewTemplates.node("cut-home-tracker-tile-emblem");viewTemplates.place(emblem, "cut-home-tracker-tile-emblem-append", "append", icon(tracker.icon));viewTemplates.place(center, "cut-home-tracker-tile-content-replace-children", "replaceChildren", emblem);
    center.onclick=busy(center,()=>{
      if(incremental)return localAction(day,()=>cutData.bumpTracker(tracker.id,day,1),{enemy:tracker.nature==='negative'});
      if(tracker.mode==='boolean')return localAction(day,()=>cutData.writeTracker(tracker.id,day,{value:value!==true}));
      edit();
    });
    if(incremental||tracker.mode==='boolean'){
      center.setAttribute('aria-keyshortcuts','F2');pressToEdit(center,edit);
    }
    const number=value===undefined?'—':typeof value==='boolean'?(value?'Sí':'No'):
      tracker.mode==='description'?'Registrado':tracker.mode==='time'?String(value).slice(11,16):scoreUI.formatAmount(value);
    const amount=viewTemplates.node("cut-home-tracker-tile-amount");
    viewTemplates.place(amount, "cut-home-tracker-tile-amount-append", "append", viewTemplates.node("cut-home-tracker-tile-span", { text: number }));
    if(incremental&&target!==undefined)viewTemplates.place(amount, "cut-home-tracker-tile-amount-append-2", "append", viewTemplates.node("cut-home-tracker-tile-tracker-target", { text: '/'+scoreUI.formatAmount(target) }));
    tile.title=tracker.name+(tracker.unit?' · '+tracker.unit:'');
    amount.setAttribute('aria-label',value===undefined?'Sin registro'+(target===undefined?'':' · Umbral '+target):amount.textContent);
    viewTemplates.place(tile, "cut-home-tracker-tile-tile-append", "append", label,decrement,center,amount);
    return tile;
  }
  function trackersSection(rows,day){
    const {section,body}=subsection('trackers','Allies & Enemies','Activity','#5D24DD',0,null,'',
      'Toca el icono para registrar. Mantén pulsado el icono o toca el nombre para editar.',
      ()=>{location.hash='#/forge/trackers?from=home';});
    body.classList.add('trackers-body');body.append(quickRecords(rows,day));
    const trackers=list(rows,'cutTracker').filter(tracker=>!['food','expense'].includes(tracker.mode));
    const grid=viewTemplates.node("cut-home-trackers-section-grid");
    for(const nature of ['positive','negative']){
      for(const tracker of trackers.filter(item=>item.nature===nature))viewTemplates.place(grid, "cut-home-trackers-section-grid-append", "append", trackerTile(rows,tracker,day));
    }
    if(grid.childElementCount)viewTemplates.place(body, "cut-home-trackers-section-content-append", "append", grid);
    return section;
  }
  const taskText=task=>[task.name,task.description].filter(Boolean).join('\n');
  async function todoEdit(day,task={},refresh=null,commit=false,nested=false,fromToday=false){
    const domainRows=task.scope==='strategic'&&!commit?await store.readAll():null;
    const form=dialog(commit?(task.reserve?'Restablecer en Today':'Add to Today'):task.id?'Editar tarea':'Nueva tarea',{glyph:'ListChecks',nested});
    const initial=taskText(task),name=field(form,'Tarea','textarea',initial);
    name.readOnly=commit;
    name.required=true;const inJournal=commit?null:field(form,'Add to Journal','checkbox',task.inJournal);inJournal?.parentElement.classList.add('ui-journal-check');
    const readTree=domainRows?developmentUI.taskFields(form,domainRows,task):()=>({});
    const defaults=!task.id&&task.scope==='strategic'?[{categoryId:task.categoryId,points:5,penalty:0,normal:false,gold:1}]:[];
    const read=components.collection(form,(commit?task.reserveRewards||task.commitments?.[day]:null)||task.rewards||defaults,{locked:Boolean(task.optionalChallenge)});
    if(fromToday&&task.id){
      const tools=viewTemplates.node("cut-home-todo-edit-tools");
      if(!task.done)viewTemplates.place(tools, "cut-home-todo-edit-tools-append", "append", components.action('Move to Future Tasks',busy(null,async()=>{
        await taskRecords.leaveToday(task.id,day,true);close();
      }),'CalendarPlus'));
      viewTemplates.place(tools, "cut-home-todo-edit-tools-append-2", "append", components.action('Eliminar tarea',()=>confirm('Eliminar tarea',task.name,async()=>{
        await taskRecords.leaveToday(task.id,day);close();close();return false;
      }),'Trash2'));
      viewTemplates.place(form, "cut-home-todo-edit-content-append", "append", tools);
    }
    submit(form,commit?'Confirmar':'Guardar tarea',async()=>{
      const text=name.value.trim();
      const content=task.id&&text===initial.trim()?{name:task.name,description:task.description}:{name:text,description:''};
      const rewards=read();
      await localAction(day,()=>commit&&task.scope==='strategic'?taskRecords.attach(task.id,day,rewards):
        taskRecords.save(day,{...task,...content,...readTree(),inJournal:inJournal?.checked??task.inJournal,rewards,
          reserve:commit?null:task.reserve,reserveRewards:commit?null:task.reserve?.kind==='future'?rewards:task.reserveRewards}),{undo:Boolean(task.id)});
      if(refresh){close();await refresh();return false;}
    });
  }
  function todo(rows,day){
    const resolved=list(rows,'cutTask').filter(item=>item.scope==='strategic'&&item.resolvedReserve&&item.completedDay===day&&!item.days?.includes(day));
    const tasks=[...taskRecords.dayTasks(rows,day),...resolved].filter(item=>!item.deleted&&!item.hiddenToday&&(item.scope!=='permanent'||fact(rows,'cutTaskDay',item.id,day)));
    const roleRow=role=>({id:'role-'+role,role,name:dailyPlan.recordFor(rows,role,day)?.text||'',done:dailyPlan.recordFor(rows,role,day)?.completed===true});
    const [transformation,task1,task2]=roleTasks.map(roleRow);
    const orderRow=fact(rows,'cutReview','todo-order',day);
    const base=[{id:'morning',divider:true},transformation,task1,{id:'afternoon',divider:true},task2,{id:'anytime',divider:true},...tasks,{id:'done',divider:true}];
    let ordered=[...(orderRow?.order||[]).map(id=>base.find(item=>item.id===id)).filter(Boolean),...base.filter(item=>!orderRow?.order.includes(item.id))];
    const {section,body}=subsection('todo',"Today's To-Do",'ListTodo','#1E90FF',base.filter(r=>r.done).length,base.filter(r=>!r.divider).length,'',
      'Arrastra tareas y divisores. Los tres objetivos enlazados conservan el mismo registro de Objectives.');
    body.classList.add('cut-todo-body');
    const stack=viewTemplates.node("cut-home-todo-stack");
    for(const item of ordered){
      const row=viewTemplates.node("cut-home-todo-row", { className: item.divider?'cut-divider':'cut-task lists-entry' });row.dataset.itemId=item.id;
      if(item.divider){
        const [,label,glyph]=dividers.find(divider=>divider[0]===item.id);
        const rule=viewTemplates.node("cut-home-todo-rule");
        viewTemplates.place(row, "cut-home-todo-row-append", "append", icon(glyph),viewTemplates.node("cut-home-todo-strong", { text: label }),rule);
      }
      else{
        row.dataset.done=String(item.done);
        const title=item.role?dailyPlan.label(item.role):item.name;
        const toggle=button((item.done?'Desmarcar ':'Completar ')+title,null,'Check');
        toggle.onclick=busy(toggle,()=>item.role?dailyPlan.write(item.role,day,{value:!item.done}):taskRecords.toggle(item.id,day,!item.done));
        toggle.classList.add('lists-check','plan-complete');toggle.setAttribute('aria-pressed',String(item.done));
        const open=()=>{
          if(!item.role){todoEdit(day,item,null,item.scope==='strategic'&&!item.done&&day===today(),false,true);return;}
          document.querySelector('.daily-plan-block').open=true;
          document.querySelector('.daily-plan-row[data-role="'+item.role+'"] .plan-edit').click();
        };
        const label=item.role?[title,item.name].filter(Boolean).join(' · '):taskText(item);
        const name=item.scope==='permanent'?viewTemplates.node("cut-home-todo-span", { text: label }):button(label,open);
        name.className='lists-entry-text cut-task-name';
        viewTemplates.place(row, "cut-home-todo-row-append-2", "append", toggle,name);
        const rewards=viewTemplates.node("cut-home-todo-rewards");
        if(item.role){
          const r=dailyPlan.rewardsFor(dailyPlan.recordFor(rows,item.role,day))||scoreEngine.defaultRewards(item.role,day,rows);
          for(const entry of [r.base,...r.additional])reward(rewards,{...entry,points:entry.score,gold:entry.gem==='gold'?1:0,normal:entry.gem==='normal'},true);
        }else for(const entry of item.rewards)reward(rewards,entry,true);
        viewTemplates.place(row, "cut-home-todo-row-append-3", "append", rewards);
        if(!item.role&&item.scope!=='permanent'){
          viewTemplates.place(row, "cut-home-todo-row-append-4", "append", button('Opciones de '+title,open,'Ellipsis'));
        }
      }
      sortableRows.attach(row,{id:item.id,group:'todo',label:item.name||item.id,move:async(target,after,targetRow)=>{
        const arranged=sortableRows.relative(ordered,item.id,target,after);
        await store.change(()=>({put:[{kind:'cutReview',key:key('cutReview','todo-order',day),id:'todo-order',day,reviewed:false,order:arranged.map(r=>r.id)}]}));
        ordered=arranged;
        sortableRows.moveElement(row,targetRow,after);
      },onError:e=>showError(body,e)});
      viewTemplates.place(stack, "cut-home-todo-stack-append", "append", row);
    }
    const tools=viewTemplates.node("cut-home-todo-tools"),add=addTaskButton(()=>todoEdit(day));
    viewTemplates.place(tools, "cut-home-todo-tools-append", "append", add);viewTemplates.place(body, "cut-home-todo-content-append", "append", stack,tools);
    return section;
  }
  function addTaskButton(action){
    const control=button('Add Task',action,'Plus');
    control.classList.add('ui-add-task','neu-btn','neu-btn--blue');viewTemplates.place(control, "cut-home-add-task-button-content-prepend", "prepend", viewTemplates.node("cut-home-add-task-button-span"));
    return control;
  }
  function reserveSection(rows,kind){
    const tasks=list(rows,'cutTask').filter(item=>item.reserve?.kind===kind&&!item.deleted&&!item.done);
    const section=viewTemplates.node("cut-home-reserve-section-section"),body=viewTemplates.node("cut-home-reserve-section-body");
    const title=kind==='due'?'Due Tasks':'Future Tasks';
    components.homeDisclosure(section,kind+'-tasks');
    components.disclosure(section,{title,glyph:kind==='due'?'Clock':'CalendarPlus',
      color:kind==='due'?'var(--color-due-tasks)':'var(--color-future-tasks)',total:tasks.length,countOnly:true,
      help:()=>helpCenter.contextual(kind+'-tasks')});
    const day=today();
    viewTemplates.place(section, "cut-home-reserve-section-section-append", "append", body);
    for(const task of tasks){
      const row=viewTemplates.node("cut-home-reserve-section-row");row.dataset.itemId=task.id;
      const done=button('Completar '+task.name,busy(null,()=>taskRecords.toggle(task.id,day,true)),'Check');done.className='lists-check plan-complete';done.setAttribute('aria-pressed','false');
      const title=button(taskText(task),()=>todoEdit(day,task));title.className='cut-task-name lists-entry-text';
      const awards=viewTemplates.node("cut-home-reserve-section-awards");
      for(const rule of task.reserveRewards||task.rewards)reward(awards,rule,true);
      viewTemplates.place(row, "cut-home-reserve-section-row-append", "append", done,title,awards,button('Restablecer en Today',()=>todoEdit(day,task,null,true),'RotateCcw'),
        button('Descartar',()=>confirm('Descartar tarea',task.name,()=>taskRecords.retire(task.id,day)),'X'));
      sortableRows.attach(row,{id:task.id,group:kind,label:task.name,move:(target,after)=>taskRecords.reorder(tasks.map(t=>t.id),task.id,target,after).then(draw),
        onError:error=>showError(body,error)});
      viewTemplates.place(body, "cut-home-reserve-section-body-append", "append", row);
    }
    if(kind==='future'){
      const actions=viewTemplates.node("cut-home-reserve-section-actions");
      viewTemplates.place(actions, "cut-home-reserve-section-actions-append", "append", addTaskButton(()=>todoEdit(day,{reserve:{kind:'future'}})));viewTemplates.place(body, "cut-home-reserve-section-body-append-2", "append", actions);
    }
    return section;
  }
  async function draw(){
    if(!mount?.root.isConnected)return;
    const current=mount,all=await store.readAll(),rows=scoreHistory.forDay(all,current.day);if(current!==mount||!current.root.isConnected)return;
    const {root,day}=current,blocks=routineEngine.projectDay(rows,day);
    const active=document.activeElement?.dataset.key,scroll=window.scrollY;
    const objective=root.querySelector(':scope>.daily-modules');
    const content=[...(objective?[objective]:[]),trackersSection(rows,day)];
    let inserted=false;
    for(const block of blocks){
      if(!inserted&&block.order>=5){content.push(todo(rows,day));inserted=true;}
      content.push(blockSection(rows,block,day));
    }
    if(!inserted)content.push(todo(rows,day));
    content.push(challengeScreen.home(all),campaignScreen.home(all));
    content.push(reserveSection(all,'due'),reserveSection(all,'future'));
    const byId=new Map(content.map(element=>[element===objective?'objectives':element.dataset.module,element]));
    root.replaceChildren(...displayPreferences.order([...byId.keys()]).map(id=>byId.get(id)));if(active)root.querySelector('[data-key="'+CSS.escape(active)+'"]')?.focus({preventScroll:true});
    window.scrollTo(0,scroll);campaignScreen.revealHome();
    if(taskToReveal){
      const item=root.querySelector('[data-item-id="'+CSS.escape(taskToReveal)+'"]');taskToReveal=null;
      if(item){const section=item.closest('details');section.open=true;item.scrollIntoView({block:'center'});item.querySelector('input,button')?.focus({preventScroll:true});}
    }
  }
  async function mountHome(host,{day}){
    const root=viewTemplates.node("cut-home-mount-home-root");
    const objectives=host.querySelector(':scope>.daily-modules');viewTemplates.place(host, "cut-home-mount-home-content-append", "append", root);if(objectives)viewTemplates.place(root, "cut-home-mount-home-root-append", "append", objectives);mount={root,day};await draw();
  }
  window.addEventListener('gamify-daily-changed',()=>draw().catch(e=>showError(mount?.root||document.body,e)));
  window.addEventListener('gamify-challenges-changed',()=>draw().catch(e=>showError(mount?.root||document.body,e)));
  return {mountHome,trackerLog,isLogRoute,mountLog,logBack,restoreLogOrigin,editTask:todoEdit,revealTask:id=>{taskToReveal=id;}};
})();
