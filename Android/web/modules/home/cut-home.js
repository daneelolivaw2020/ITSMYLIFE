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
    const section=viewTemplates.clone('home-section'),body=viewTemplates.hook(section,'body');
    components.homeDisclosure(section,id);
    components.disclosure(section,{title,glyph,color,done,total,settings,help:()=>{
      if(id==='block-DA'||id.startsWith('block-')||id==='trackers'||id==='todo'){
        helpCenter.contextual(id==='block-DA'?'daily-actions':id.startsWith('block-')?'bloques':id==='todo'?'tareas':'trackers');
        return;
      }
      const form=dialog(title,{glyph:'CircleHelp'});const paragraph=viewTemplates.clone('home-help');paragraph.textContent=help;form.append(paragraph);
    }});
    const description=viewTemplates.hook(section,'purpose');if(purpose)description.textContent=purpose;else description.remove();return {section,body};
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
    const layout=viewTemplates.fragment('home-block-content'),hook=name=>viewTemplates.hook(layout,name),tiles=hook('tiles');
    for(const item of model.actions){
      const state=item.value===true?'done':item.value===false?'failed':'pending';
      const stateLabel={done:'Completada',failed:'Fallida',pending:'Pendiente'}[state];
      const tile=button(item.name+' · '+stateLabel,async()=>{
        if(item.deferred)return;
        await routineEngine.setValue(item.id,day,item.value===true?false:item.value===false?null:true);
      });
      tile.onclick=busy(tile,tile.onclick);
      tile.className='cut-tile';tile.dataset.key='action-'+item.id;tile.dataset.name=item.name;tile.dataset.done=String(item.done);tile.dataset.state=state;
      const content=viewTemplates.fragment('home-action-content'),markerSlot=viewTemplates.hook(content,'state');viewTemplates.hook(content,'label').textContent=item.name;
      if(!item.deferred){
        const marker=icon({done:'Check',failed:'X',pending:'Circle'}[state]);marker.classList.add('cut-action-state');
        markerSlot.replaceWith(marker);
      }else markerSlot.remove();
      tile.replaceChildren(content);
      for(const rule of scoreEngine.activeRules(rows,day,'action',item.id))reward(tile,rule);
      if(item.deferred){tile.disabled=true;if(!item.recorded)tile.append(viewTemplates.clone('home-action-unverified'));}
      actionHelp(tile,item.description);
      if(item.description)tile.setAttribute('aria-description','Mantén pulsado o usa F2 para consultar la descripción.');
      tiles.append(tile);
    }
    if(!model.actions.length)tiles.append(viewTemplates.clone('home-block-empty'));
    if(model.conditions.length){
      const row=hook('conditions');
      for(const cond of model.conditions){
        const checkbox=field(row,cond.label,'checkbox',cond.done);checkbox.disabled=model.state!=='pending'&&!model.automatic;
        checkbox.onchange=busy(checkbox,()=>routineEngine.setResolution(block.id,day,null,cond.id,checkbox.checked));
      }
    }else hook('conditions').remove();
    if(block.id!=='DA'){
      const label=hook('rewards');if(!rules.length)hook('title').remove();
      for(const rule of rules)reward(label,rule);

      if(model.state==='pending'||model.automatic){
        if(model.automatic)hook('automatic').textContent=model.state==='applied'?'Applied · automático':'Denied · automático';else hook('automatic').remove();
        const m=rules.reduce((tot,r)=>dailyEngine.add(tot,Math.min(r.points,r.cap)),0),r=rules.reduce((tot,r)=>dailyEngine.add(tot,r.penalty),0);
        const apply=button(m?'Apply +'+m:'Apply'),deny=button(r?'Deny −'+r:'Deny');
        apply.className='cut-apply';deny.className='cut-deny';
        apply.onclick=busy(apply,()=>routineEngine.setResolution(block.id,day,'applied'));
        deny.onclick=busy(deny,()=>routineEngine.setResolution(block.id,day,'denied'));hook('apply').replaceWith(apply);hook('deny').replaceWith(deny);hook('state').remove();hook('undo').remove();
       }else{hook('automatic').remove();hook('apply').remove();hook('deny').remove();hook('state').textContent=model.state==='applied'?'Applied':'Denied';hook('undo').replaceWith(button('Undo',busy(null,()=>routineEngine.setResolution(block.id,day,'pending'))));}
    }else hook('footer').remove();
    body.append(layout);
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
    const actions=viewTemplates.clone('home-tracker-edit-actions'),hook=name=>viewTemplates.hook(actions,name);
    const fromHome=location.hash===''||location.hash==='#/';
    if(fromHome){
      hook('log').replaceWith(button('Consultar registro',()=>trackerLog(tracker.id,day,true),'NotebookPen'));
      hook('settings').replaceWith(button('Configurar en The Forge',()=>{location.hash=cutForge.href('trackers',tracker.id)+'?from=home';},'Settings'));
    }else{hook('log').remove();hook('settings').remove();}
    if(record.value!==undefined||record.record?.note){
      hook('delete').replaceWith(button('Borrar registro',()=>confirm('Borrar registro',tracker.name,async()=>{
        await localAction(day,()=>tracker.mode==='event'?cutData.clearEventDay(tracker.id,day):
          cutData.writeTracker(tracker.id,day,{value:null,note:null}),{undo:true});
        close();close();await options.refresh?.();return false;
      }),'Trash2'));
    }else hook('delete').remove();
    if(actions.childElementCount)form.append(actions);
    if(options.rules?.length){
      const list=viewTemplates.clone('home-tracker-rules');
      for(const rule of options.rules){
        if(rule.condition==='none')continue;
        const line=viewTemplates.clone('home-tracker-rule');
        const condition=rule.condition==='threshold'?rule.operator.replace('<=','≤').replace('>=','≥')+' '+rule.target:
          rule.condition==='units'?'Por unidad · tope '+rule.cap:'Al cumplir';
        const split=rule.timing==='split'?cutData.splitSide(tracker,rule.operator):null;
        const when=split==='minimum'?'Cumple ahora · incumple al cierre':split==='maximum'?'Exceso ahora · cumple al cierre':
          {immediate:'Inmediato',close:'Al cierre',next:'Día siguiente'}[rule.timing];
        viewTemplates.hook(line,'condition').textContent=condition+(when?' · '+when:'');reward(line,rule,true);list.append(line);
      }
      if(list.childElementCount)form.append(list);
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
  function logTotal(tracker,record){const count=record.activeEvents.length;return tracker.mode==='expense'?currency(record.value??0):count+' reg';}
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
    const trashField=hook('trash-food'),trashFood=tracker.mode==='food'?cutUI.bindField(trashField,'Trash Food','checkbox',event.trashFood):null;
    if(!trashFood)trashField.remove();
    const consecutive=!event.id&&['expense','food'].includes(tracker.mode);
    const saved=hook('saved');if(!consecutive)saved.remove();
    form.append(layout);
    submit(form,consecutive?'Guardar':'Guardar evento',async keep=>{
      saved.textContent='';
      await localAction(day,()=>cutData.writeEvent(tracker.id,day,{id:event.id,time:clock.value,description:desc.value||tracker.name,
        amount:amount?.valueAsNumber??0,necessary:necessary?.checked,trashFood:trashFood?.checked}),{undo:Boolean(event.id)});
      if(!keep){await options.refresh?.();return;}
      clock.value=day===today()?time():'';desc.value='';
      if(amount)amount.value='';if(necessary)necessary.checked=false;if(trashFood)trashFood.checked=false;
      clock.focus();
      try{
        await options.refresh?.();
        if(total.isConnected)total.textContent='Total '+currency(values(await store.readAll(),tracker,day).value??0);
        saved.textContent='Registro guardado.';
      }catch(error){saved.textContent='Registro guardado. '+error.message;}
    },undefined,consecutive?{label:'Siguiente'}:null);
  }
  function logTSV(mode,day,events){
    const columns=mode==='expense'?['Fecha','Hora','Concepto','Importe MXN','Necessary']:['Fecha','Hora','Alimento y cantidad','Trash Food'];
    const table=events.filter(event=>event.day===day&&!event.voidedAt).map(event=>{
      const fields=[event.day,event.time,event.description];
      if(mode==='expense')fields.push(event.amount,event.necessary?'Sí':'No');else fields.push(event.trashFood===undefined?'':event.trashFood?'Sí':'No');
      return fields;
    });
    return [columns,...table].map(row=>row.map(value=>String(value??'').replace(/[\t\r\n\u2028\u2029]+/g,' ')).join('\t')).join('\n');
  }
  function eventTracker(body,tracker,day,record,refresh=null){
    const box=viewTemplates.clone('home-event-tracker'),hook=name=>viewTemplates.hook(box,name),events=hook('events');
    const log=refresh&&['food','expense'].includes(tracker.mode);
    const addLabel=tracker.mode==='expense'?'Add Expense':tracker.mode==='food'?'Add Food':'Agregar evento';
    const add=()=>eventEditor(tracker,day,{}, {nested:Boolean(refresh),refresh,record});
    const history=()=>{location.hash='#/daily/history/'+encodeURIComponent(tracker.id)+'?'+new URLSearchParams({end:day,...(isLogRoute()?{from:logHash(tracker.id,day)}:{})});};
    const total=['food','expense'].includes(tracker.mode)?logTotal(tracker,record):record.value===undefined?'Sin registro':String(record.value);
    hook('icon').replaceWith(icon(tracker.icon));hook('name').textContent=tracker.name;hook('total').textContent=total;
    if(log){
      box.classList.add('daily-log-table');
      const tools=viewTemplates.clone('home-event-tools'),toolHook=name=>viewTemplates.hook(tools,name),feedback=toolHook('feedback');
      const tool=(label,fn,glyph,primary=false)=>{const control=button(label,fn,glyph);control.classList.add('ui-action',primary?'ui-action-primary':'ui-action-neutral','log-tool');control.title=label;return control;};
      const copy=tool('Copiar TSV',null,'Copy');
      copy.disabled=!record.activeEvents.length;
      copy.onclick=busy(copy,async()=>{await cutUI.copyText(logTSV(tracker.mode,day,record.events));feedback.textContent='Copiado';});
      const exportData=tool('Exportar todos los datos',run(tools,async()=>{await tabularExport.log(await store.readAll(),tracker.id);feedback.textContent='Exportación preparada';}),'Download');
      toolHook('add').replaceWith(tool(addLabel,add,'Plus',true));toolHook('history').replaceWith(tool('Ver historial',history,'ChartLine'));toolHook('copy').replaceWith(copy);toolHook('export').replaceWith(exportData);hook('tools').replaceWith(tools);
      const expense=tracker.mode==='expense',columns=expense?['Hora','Concepto','MXN','Nec.','']:['Hora','Alimento','Trash Food',''];
      const rows=record.events.map(event=>{
        const edit=button(event.description,()=>eventEditor(tracker,day,event,{nested:true,refresh,record}));edit.classList.add('log-description');edit.disabled=Boolean(event.voidedAt);
        // Keep live toggles in the table as well as in the editor.
        const check=document.createElement('input');check.type='checkbox';check.checked=expense?event.necessary:event.trashFood===true;
        check.setAttribute('aria-label',(expense?'Necessary':'Trash Food')+' · '+event.description);
        if(!expense&&event.trashFood===undefined)check.indeterminate=true;
        check.onchange=busy(check,async()=>{await localAction(day,()=>cutData.writeEvent(tracker.id,day,{...event,...(expense?{necessary:check.checked}:{trashFood:check.checked})}),{undo:true});await refresh();});
        const flag=event.voidedAt?'—':check;
        const remove=event.voidedAt?'Anulado':tool('Eliminar evento',()=>confirm('Eliminar evento',event.description,async()=>{await localAction(day,()=>cutData.eraseEvent(event.id),{undo:true});await refresh();}),'Trash2');
        return [event.time||'—',edit,...(expense?[currency(event.amount)]:[]),flag,remove];
      });
      events.before(components.dataTable(tracker.name,columns,rows));
    }else hook('tools').remove();
    if(!log)for(const event of record.events){
      const row=viewTemplates.clone('home-event-row'),rowHook=name=>viewTemplates.hook(row,name),label=(event.time||'Sin hora registrada')+' · '+event.description;
      const edit=button(label,()=>eventEditor(tracker,day,event,{nested:Boolean(refresh),refresh,record}));edit.className='cut-event-name';rowHook('edit').replaceWith(edit);
      rowHook('value').textContent=tracker.mode==='food'?(event.trashFood?'Trash Food':'—'):tracker.mode==='expense'?'$'+event.amount:event.voidedAt?'Anulado':event.reversedAmount?String(cutData.eventAmount(event))+' de '+event.amount:String(event.amount);
      if(event.voidedAt){edit.disabled=true;rowHook('necessary').remove();rowHook('delete').remove();events.before(row);continue;}
      if(tracker.mode==='expense'){
        const necessary=field(row,'Necessary','checkbox',event.necessary);
        necessary.onchange=busy(necessary,async()=>{await localAction(day,()=>cutData.writeEvent(tracker.id,day,{...event,necessary:necessary.checked}),{silent:true});await refresh?.();});
        rowHook('necessary').replaceWith(necessary.closest('.cut-field'));
      }else rowHook('necessary').remove();
      rowHook('delete').replaceWith(button('Eliminar evento',()=>confirm('Eliminar evento',label,async()=>{await localAction(day,()=>cutData.eraseEvent(event.id),{undo:true});await refresh?.();}),'X'));
      events.before(row);
    }
    events.remove();if(tracker.mode==='event'&&record.legacyValue!==undefined)hook('legacy').textContent='Registro Sí/No anterior · '+(record.legacyValue?'Sí':'No');else hook('legacy').remove();
    if(tracker.mode==='event'&&record.record?.eventAdjustment!==undefined){
      hook('adjustment').textContent='Corrección manual · '+scoreUI.formatBalance(record.record.eventAdjustment);
    }else hook('adjustment').remove();
    if(tracker.mode==='event'&&refresh)hook('edit-total').replaceWith(button('Editar total',()=>trackerEdit(tracker,day,record,{nested:true,refresh})));else hook('edit-total').remove();
    if(refresh&&!log)hook('history').replaceWith(button('Ver historial',history));else hook('history').remove();
    if(!log)hook('add').replaceWith(button(addLabel,add));else hook('add').remove();
    if(tracker.mode==='expense'){
      const complete=field(box,record.events.length?'Confirmar registro completo':'Confirmar cero gastos','checkbox',record.record?.confirmed===true);
      complete.onchange=busy(complete,async()=>{await localAction(day,()=>cutData.writeTracker(tracker.id,day,{confirmed:complete.checked?true:null}),{undo:!complete.checked});await refresh?.();});
    }
    body.append(box);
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
    const page=viewTemplates.clone('home-log-page'),body=viewTemplates.hook(page,'body');
    viewTemplates.hook(page,'header').replaceWith(components.pageHeader(id==='expenses'?'Expenses Log':'Food Log',id==='expenses'?'CircleDollarSign':'Utensils',logBack));main.replaceChildren(page);
    await renderTrackerLog(id,day,body);
  }
  async function renderTrackerLog(id,initial,full=null,nested=false){
    const all=await store.readAll();
    const lookup=(rows,day)=>find(scoreHistory.forDay(rows,day),'cutTracker',id);
    const tracker=lookup(all,initial)||find(all,'cutTracker',id);
    if(!tracker)return;
    const panel=full||dialog('Registro · '+tracker.name,{glyph:'NotebookPen',nested}),layout=viewTemplates.fragment('home-log-content'),bar=viewTemplates.hook(layout,'bar'),body=viewTemplates.hook(layout,'body');
    let selected=initial;
    function select(day){selected=day;if(full)history.replaceState(null,'',logHash(id,day));draw();}
    panel.append(layout);
    const draw=async()=>{
      if(!cutData.validDay(selected)||selected>today()||!panel.isConnected)return;
      const day=selected;
      const rows=await store.readAll(),local=lookup(rows,day);
      if(selected!==day||!panel.isConnected)return;
      bar.replaceChildren(components.dateNavigator('Fecha',day,today(),select));
      body.replaceChildren();
      if(!local){body.append(viewTemplates.clone('home-log-missing'));return;}
      const record=values(rows,local,day);
      if(['event','food','expense'].includes(local.mode)){
        eventTracker(body,local,day,record,draw);
        if(!record.events.length)body.append(viewTemplates.clone('home-log-empty'));
        return;
      }
      const value=record.value;
      const content=viewTemplates.fragment('home-log-record'),hook=name=>viewTemplates.hook(content,name);hook('value').textContent=value===undefined?'Sin valor registrado':typeof value==='boolean'?value?'Sí':'No':String(value)+' '+(local.unit||'');
      if(record.record?.at)hook('time').textContent=new Intl.DateTimeFormat('es-MX',{timeZone:'America/Mexico_City',timeStyle:'short'}).format(new Date(record.record.at));else hook('time').remove();
      if(record.record?.note)hook('note').textContent=record.record.note;else hook('note').remove();
      hook('edit').replaceWith(button('Editar registro',()=>trackerEdit(local,day,record,{nested:true,refresh:draw}),'Pencil'));hook('history').replaceWith(button('Ver historial',()=>{location.hash='#/daily/history/'+encodeURIComponent(id)+'?end='+day;},'ChartLine'));
      if(record.record)hook('delete').replaceWith(button('Quitar registro',()=>confirm('Quitar registro',local.name,async()=>{
        await localAction(day,()=>cutData.writeTracker(id,day,{value:null,note:null}),{undo:true});await draw();
      }),'Trash2'));else hook('delete').remove();
      body.append(content);
    };
    await draw();
  }
  function quickRecords(rows,day){
    const bar=viewTemplates.clone('home-quick-records');
    bar.hidden=!displayPreferences.visible('trackers');
    for(const tracker of list(rows,'cutTracker').filter(row=>['food','expense'].includes(row.mode))){
      const record=values(rows,tracker,day),add=button(tracker.name,()=>eventEditor(tracker,day,{}, {record,quick:true}),tracker.icon);
      const label=viewTemplates.clone('home-quick-record-label');
      viewTemplates.hook(label,'name').textContent=tracker.name;
      viewTemplates.hook(label,'total').textContent=logTotal(tracker,record);
      add.append(label);
      const group=viewTemplates.clone('home-quick-record');viewTemplates.hook(group,'add').replaceWith(add);viewTemplates.hook(group,'log').replaceWith(button('Consultar registro de '+tracker.name,()=>trackerLog(tracker.id,day),'NotebookPen'));bar.append(group);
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
    const tile=viewTemplates.clone('home-tracker'),hook=name=>viewTemplates.hook(tile,name);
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
    const emblem=viewTemplates.clone('home-tracker-emblem');viewTemplates.hook(emblem,'icon').replaceWith(icon(tracker.icon));center.replaceChildren(emblem);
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
    const amount=hook('amount');hook('number').textContent=number;if(incremental&&target!==undefined)hook('target').textContent='/'+scoreUI.formatAmount(target);else hook('target').remove();
    tile.title=tracker.name+(tracker.unit?' · '+tracker.unit:'');
    amount.setAttribute('aria-label',value===undefined?'Sin registro'+(target===undefined?'':' · Umbral '+target):amount.textContent);
    hook('label').replaceWith(label);hook('decrement').replaceWith(decrement);hook('center').replaceWith(center);
    return tile;
  }
  function trackersSection(rows,day){
    const {section,body}=subsection('trackers','Allies & Enemies','Activity','#5D24DD',0,null,'',
      'Toca el icono para registrar. Mantén pulsado el icono o toca el nombre para editar.',
      ()=>{location.hash='#/forge/trackers?from=home';});
    body.classList.add('trackers-body');body.append(quickRecords(rows,day));
    const trackers=list(rows,'cutTracker').filter(tracker=>!['food','expense'].includes(tracker.mode));
    const grid=viewTemplates.clone('home-tracker-grid');
    for(const nature of ['positive','negative']){
      for(const tracker of trackers.filter(item=>item.nature===nature))grid.append(trackerTile(rows,tracker,day));
    }
    if(grid.childElementCount)body.append(grid);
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
      const tools=viewTemplates.clone('home-todo-editor-tools'),hook=name=>viewTemplates.hook(tools,name);
      if(!task.done)hook('move').replaceWith(components.action('Move to Future Tasks',busy(null,async()=>{
        await taskRecords.leaveToday(task.id,day,true);close();
      }),'CalendarPlus'));else hook('move').remove();
      hook('delete').replaceWith(components.action('Eliminar tarea',()=>confirm('Eliminar tarea',task.name,async()=>{
        await taskRecords.leaveToday(task.id,day);close();close();return false;
      }),'Trash2'));
      form.append(tools);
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
    const roleRow=role=>({id:'role-'+role,role,name:dailyPlan.recordFor(rows,role,day)?.text||'',done:dailyPlan.recordFor(rows,role,day)?.completed===true,completed:dailyPlan.recordFor(rows,role,day)?.completed??null});
    const [transformation,task1,task2]=roleTasks.map(roleRow);
    const orderRow=fact(rows,'cutReview','todo-order',day);
    const base=[{id:'morning',divider:true},transformation,task1,{id:'afternoon',divider:true},task2,{id:'anytime',divider:true},...tasks,{id:'done',divider:true}];
    let ordered=[...(orderRow?.order||[]).map(id=>base.find(item=>item.id===id)).filter(Boolean),...base.filter(item=>!orderRow?.order.includes(item.id))];
    const {section,body}=subsection('todo',"Today's To-Do",'ListTodo','#1E90FF',base.filter(r=>r.done).length,base.filter(r=>!r.divider).length,'',
      'Arrastra tareas y divisores. Los tres objetivos enlazados conservan el mismo registro de Objectives.');
    body.classList.add('cut-todo-body');
    const layout=viewTemplates.fragment('home-todo-content'),stack=viewTemplates.hook(layout,'rows');
    for(const item of ordered){
      const row=viewTemplates.clone(item.divider?'home-todo-divider':'ui-task-row'),hook=name=>viewTemplates.hook(row,name);row.dataset.itemId=item.id;
      if(item.divider){
        const [,label,glyph]=dividers.find(divider=>divider[0]===item.id);
        hook('icon').replaceWith(icon(glyph));hook('title').textContent=label;
      }
      else{
        row.dataset.done=String(item.done);
        const title=item.role?dailyPlan.label(item.role):item.name;
        const failed=item.role&&item.completed===false;
        row.dataset.state=failed?'failed':item.done?'done':'pending';
        const toggle=components.completionButton((item.role?(item.done?'Marcar fallido ':failed?'Dejar pendiente ':'Completar '):(item.done?'Desmarcar ':'Completar '))+title,row.dataset.state,null,{className:'cut-icon'});
        toggle.onclick=busy(toggle,()=>item.role?dailyPlan.write(item.role,day,{value:dailyPlan.nextState(item.completed)}):taskRecords.toggle(item.id,day,!item.done));
        const open=()=>{
          if(!item.role){todoEdit(day,item,null,item.scope==='strategic'&&!item.done&&day===today(),false,true);return;}
          document.querySelector('.daily-plan-block').open=true;
          document.querySelector('.daily-plan-row[data-role="'+item.role+'"] .plan-edit').click();
        };
        const label=item.role?[title,item.name].filter(Boolean).join(' · '):taskText(item);
        const name=item.scope==='permanent'?viewTemplates.clone('home-task-name'):button(label,open);if(item.scope==='permanent')name.textContent=label;
        name.className='lists-entry-text cut-task-name';
        hook('toggle').replaceWith(toggle);hook('name').replaceWith(name);const rewards=hook('rewards');hook('restore').remove();hook('delete').remove();
        if(item.role){
          const r=dailyPlan.rewardsFor(dailyPlan.recordFor(rows,item.role,day))||scoreEngine.defaultRewards(item.role,day,rows);
          for(const entry of [r.base,...r.additional])reward(rewards,{...entry,points:entry.score,gold:entry.gem==='gold'?1:0,normal:entry.gem==='normal'},true);
        }else for(const entry of item.rewards)reward(rewards,entry,true);
        if(!item.role&&item.scope!=='permanent')hook('options').replaceWith(button('Opciones de '+title,open,'Ellipsis'));else hook('options').remove();
      }
      sortableRows.attach(row,{id:item.id,group:'todo',label:item.name||item.id,move:async(target,after,targetRow)=>{
        const arranged=sortableRows.relative(ordered,item.id,target,after);
        await store.change(()=>({put:[{kind:'cutReview',key:key('cutReview','todo-order',day),id:'todo-order',day,reviewed:false,order:arranged.map(r=>r.id)}]}));
        ordered=arranged;
        sortableRows.moveElement(row,targetRow,after);
      },onError:e=>showError(body,e)});
      stack.append(row);
    }
    viewTemplates.hook(layout,'add').replaceWith(addTaskButton(()=>todoEdit(day)));body.append(layout);
    return section;
  }
  function addTaskButton(action){
    const control=button('Add Task',action,'Plus');
    control.classList.add('ui-add-task','neu-btn','neu-btn--blue');control.prepend(viewTemplates.clone('home-task-add-label'));
    return control;
  }
  function reserveSection(rows,kind){
    const tasks=list(rows,'cutTask').filter(item=>item.reserve?.kind===kind&&!item.deleted&&!item.done);
    const section=viewTemplates.clone('home-reserve'),hook=name=>viewTemplates.hook(section,name),body=hook('body'),taskSlot=hook('tasks');
    const title=kind==='due'?'Due Tasks':'Future Tasks';
    components.homeDisclosure(section,kind+'-tasks');
    components.disclosure(section,{title,glyph:kind==='due'?'Clock':'CalendarPlus',
      color:kind==='due'?'var(--color-due-tasks)':'var(--color-future-tasks)',total:tasks.length,countOnly:true,
      help:()=>helpCenter.contextual(kind+'-tasks')});
    const day=today();
    for(const task of tasks){
      const row=viewTemplates.clone('ui-task-row'),rowHook=name=>viewTemplates.hook(row,name);row.dataset.itemId=task.id;
      const done=components.completionButton('Completar '+task.name,'pending',busy(null,()=>taskRecords.toggle(task.id,day,true)));
      const title=button(taskText(task),()=>todoEdit(day,task));title.className='cut-task-name lists-entry-text';
      const awards=rowHook('rewards');
      for(const rule of task.reserveRewards||task.rewards)reward(awards,rule,true);
      rowHook('toggle').replaceWith(done);rowHook('name').replaceWith(title);rowHook('options').remove();rowHook('restore').replaceWith(button('Restablecer en Today',()=>todoEdit(day,task,null,true),'RotateCcw'));rowHook('delete').replaceWith(button('Descartar',()=>confirm('Descartar tarea',task.name,()=>taskRecords.retire(task.id,day)),'X'));
      sortableRows.attach(row,{id:task.id,group:kind,label:task.name,move:(target,after)=>taskRecords.reorder(tasks.map(t=>t.id),task.id,target,after).then(draw),
        onError:error=>showError(body,error)});
      taskSlot.before(row);
    }
    taskSlot.remove();if(kind==='future')hook('add').replaceWith(addTaskButton(()=>todoEdit(day,{reserve:{kind:'future'}})));else hook('tools').remove();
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
    const root=viewTemplates.clone('home-root');
    const objectives=host.querySelector(':scope>.daily-modules');host.append(root);if(objectives)root.append(objectives);mount={root,day};await draw();
  }
  window.addEventListener('gamify-daily-changed',()=>draw().catch(e=>showError(mount?.root||document.body,e)));
  window.addEventListener('gamify-challenges-changed',()=>draw().catch(e=>showError(mount?.root||document.body,e)));
  return {mountHome,trackerLog,isLogRoute,mountLog,logBack,restoreLogOrigin,editTask:todoEdit,revealTask:id=>{taskToReveal=id;}};
})();
