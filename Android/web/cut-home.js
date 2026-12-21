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
    const section=n('details','cut-section'),body=n('div','cut-body');
    components.homeDisclosure(section,id);
    components.disclosure(section,{title,glyph,color,done,total,settings,help:()=>{
      if(id==='block-DA'||id.startsWith('block-')||id==='trackers'||id==='todo'){
        helpCenter.contextual(id==='block-DA'?'daily-actions':id.startsWith('block-')?'bloques':id==='todo'?'tareas':'trackers');
        return;
      }
      const form=dialog(title,{glyph:'CircleHelp'});form.append(n('p','',help));
    }});
    if(purpose)body.append(n('p','cut-purpose',purpose));
    section.append(body);return {section,body};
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
    const tiles=n('div','cut-wall');
    for(const item of model.actions){
      const state=item.value===true?'done':item.value===false?'failed':'pending';
      const stateLabel={done:'Completada',failed:'Fallida',pending:'Pendiente'}[state];
      const tile=button(item.name+' · '+stateLabel,async()=>{
        if(item.deferred)return;
        await routineEngine.setValue(item.id,day,item.value===true?false:item.value===false?null:true);
      });
      tile.onclick=busy(tile,tile.onclick);
      tile.className='cut-tile';tile.dataset.key='action-'+item.id;tile.dataset.name=item.name;tile.dataset.done=String(item.done);tile.dataset.state=state;
      tile.replaceChildren(n('span','cut-action-label',item.name));
      if(!item.deferred){
        const marker=icon({done:'Check',failed:'X',pending:'Circle'}[state]);marker.classList.add('cut-action-state');
        tile.prepend(marker);
      }
      for(const rule of scoreEngine.activeRules(rows,day,'action',item.id))reward(tile,rule);
      if(item.deferred){tile.disabled=true;if(!item.recorded)tile.append(n('small','','Por verificar'));}
      actionHelp(tile,item.description);
      if(item.description)tile.setAttribute('aria-description','Mantén pulsado o usa F2 para consultar la descripción.');
      tiles.append(tile);
    }
    if(!model.actions.length)tiles.append(n('p','','Sin acciones. Añade una acción desde The Forge.'));
    body.append(tiles);
    if(model.conditions.length){
      const row=n('div','cut-conditions');
      for(const cond of model.conditions){
        const checkbox=field(row,cond.label,'checkbox',cond.done);checkbox.disabled=model.state!=='pending'&&!model.automatic;
        checkbox.onchange=busy(checkbox,()=>routineEngine.setResolution(block.id,day,null,cond.id,checkbox.checked));
      }
      body.append(row);
    }
    if(block.id!=='DA'){
      const footer=n('div','cut-resolution'),label=n('div','cut-reward-group');
      if(rules.length)label.append(n('span','','Block Reward'));
      for(const rule of rules)reward(label,rule);
      footer.append(label);
      const controls=n('div','cut-resolution-controls');
      if(model.state==='pending'||model.automatic){
        if(model.automatic)controls.append(n('small','',model.state==='applied'?'Applied · automático':'Denied · automático'));
        const m=rules.reduce((tot,r)=>dailyEngine.add(tot,Math.min(r.points,r.cap)),0),r=rules.reduce((tot,r)=>dailyEngine.add(tot,r.penalty),0);
        const apply=button(m?'Apply +'+m:'Apply'),deny=button(r?'Deny −'+r:'Deny');
        apply.className='cut-apply';deny.className='cut-deny';
        apply.onclick=busy(apply,()=>routineEngine.setResolution(block.id,day,'applied'));
        deny.onclick=busy(deny,()=>routineEngine.setResolution(block.id,day,'denied'));controls.append(apply,deny);
      }else controls.append(n('strong','',model.state==='applied'?'Applied':'Denied'),button('Undo',busy(null,()=>routineEngine.setResolution(block.id,day,'pending'))));
      footer.append(controls);body.append(footer);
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
    const actions=n('div','ui-record-actions');
    const fromHome=location.hash===''||location.hash==='#/';
    if(fromHome){
      actions.append(button('Consultar registro',()=>trackerLog(tracker.id,day,true),'NotebookPen'),
        button('Configurar en The Forge',()=>{location.hash=cutForge.href('trackers',tracker.id)+'?from=home';},'Settings'));
    }
    if(record.value!==undefined||record.record?.note){
      actions.append(button('Borrar registro',()=>confirm('Borrar registro',tracker.name,async()=>{
        await localAction(day,()=>tracker.mode==='event'?cutData.clearEventDay(tracker.id,day):
          cutData.writeTracker(tracker.id,day,{value:null,note:null}),{undo:true});
        close();close();await options.refresh?.();return false;
      }),'Trash2'));
    }
    if(actions.childElementCount)form.append(actions);
    if(options.rules?.length){
      const list=n('ul','tracker-editor-rules');
      for(const rule of options.rules){
        if(rule.condition==='none')continue;
        const line=n('li');
        const condition=rule.condition==='threshold'?rule.operator.replace('<=','≤').replace('>=','≥')+' '+rule.target:
          rule.condition==='units'?'Por unidad · tope '+rule.cap:'Al cumplir';
        const split=rule.timing==='split'?cutData.splitSide(tracker,rule.operator):null;
        const when=split==='minimum'?'Cumple ahora · incumple al cierre':split==='maximum'?'Exceso ahora · cumple al cierre':
          {immediate:'Inmediato',close:'Al cierre',next:'Día siguiente'}[rule.timing];
        line.append(n('span','',condition+(when?' · '+when:'')));reward(line,rule,true);list.append(line);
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
  function eventEditor(tracker,day,event={},options={}){
    const form=dialog(event.id?'Editar '+tracker.name:'Registrar '+tracker.name,{glyph:tracker.icon,nested:options.nested});
    const total=n('strong','ui-expense-total');
    if(tracker.mode==='expense'&&options.record){
      const message=options.record.record?.confirmed?' · Confirmado':'';
      total.textContent='Total '+currency(options.record.value??0)+message;form.append(total);
    }
    if(options.quick)form.append(button('Ver registro completo',()=>trackerLog(tracker.id,day,true)));
    const clock=field(form,'Hora','time',event.id?event.time:day===today()?time():null);clock.required=tracker.mode!=='event';
    const desc=field(form,tracker.mode==='expense'?'Concepto':tracker.mode==='food'?'Alimento y cantidad':'Nota del evento','textarea',event.description);
    desc.required=tracker.mode!=='event';
    const amount=tracker.mode==='food'?null:field(form,tracker.mode==='expense'?'Importe MXN':'Cantidad','number',event.amount??(tracker.mode==='event'?tracker.step:''));
    const necessary=tracker.mode==='expense'?field(form,'Necessary','checkbox',event.necessary):null;
    const consecutive=!event.id&&['expense','food'].includes(tracker.mode);
    const saved=n('span','cut-context');saved.setAttribute('role','status');
    if(consecutive)form.append(saved);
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
    const box=n('section','cut-events'),heading=n('div','cut-event-heading');
    const log=refresh&&['food','expense'].includes(tracker.mode);
    const addLabel=tracker.mode==='expense'?'Add Expense':tracker.mode==='food'?'Add Food':'Agregar evento';
    const add=()=>eventEditor(tracker,day,{}, {nested:Boolean(refresh),refresh,record});
    const history=()=>{location.hash='#/daily/history/'+encodeURIComponent(tracker.id)+'?'+new URLSearchParams({end:day,...(isLogRoute()?{from:logHash(tracker.id,day)}:{})});};
    const total=tracker.mode==='food'?'kcal pendientes':record.value===undefined?'Sin registro':tracker.mode==='expense'?currency(record.value):String(record.value);
    heading.append(icon(tracker.icon),n('strong','',tracker.name),n('span','',total));box.append(heading);
    if(log){
      const {action}=components,tools=n('div','ui-toolbar'),feedback=n('span','cut-context');
      feedback.setAttribute('role','status');
      const copy=action('Copiar TSV',null,'Copy');
      copy.disabled=!record.events.some(event=>event.day===day&&!event.voidedAt);
      copy.onclick=busy(copy,async()=>{
        await cutUI.copyText(logTSV(tracker.mode,day,record.events));
        feedback.textContent='Copiado';
      });
      const exportData=action('Exportar todos los datos',run(tools,async()=>{
        await tabularExport.log(await store.readAll(),tracker.id);feedback.textContent='Exportación preparada';
      }),'Download');
      tools.append(action(addLabel,add,'SquarePen','primary'),action('Ver historial',history,'ChartLine'),copy,exportData,feedback);
      box.append(tools);
    }
    for(const event of record.events){
      const row=n('div','cut-event-row'),label=(event.time||'Sin hora registrada')+' · '+event.description;
      const edit=button(label,()=>eventEditor(tracker,day,event,{nested:Boolean(refresh),refresh,record}));edit.className='cut-event-name';row.append(edit);
      row.append(n('span','',tracker.mode==='food'?'Pending':tracker.mode==='expense'?'$'+event.amount:event.voidedAt?'Anulado':event.reversedAmount?String(cutData.eventAmount(event))+' de '+event.amount:String(event.amount)));
      if(event.voidedAt){edit.disabled=true;box.append(row);continue;}
      if(tracker.mode==='expense'){
        const necessary=field(row,'Necessary','checkbox',event.necessary);
        necessary.onchange=busy(necessary,async()=>{await localAction(day,()=>cutData.writeEvent(tracker.id,day,{...event,necessary:necessary.checked}),{silent:true});await refresh?.();});
      }
      row.append(button('Eliminar evento',()=>confirm('Eliminar evento',label,async()=>{await localAction(day,()=>cutData.eraseEvent(event.id),{undo:true});await refresh?.();}),'X'));
      box.append(row);
    }
    if(tracker.mode==='event'&&record.legacyValue!==undefined)box.append(n('p','cut-context','Registro Sí/No anterior · '+(record.legacyValue?'Sí':'No')));
    if(tracker.mode==='event'&&record.record?.eventAdjustment!==undefined){
      box.append(n('p','cut-context','Corrección manual · '+scoreUI.formatBalance(record.record.eventAdjustment)));
    }
    if(tracker.mode==='event'&&refresh)box.append(button('Editar total',()=>trackerEdit(tracker,day,record,{nested:true,refresh})));
    if(refresh&&!log)box.append(button('Ver historial',history));
    if(!log)box.append(button(addLabel,add));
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
    const page=n('section','ui-page tracker-log-page'),body=n('div','ui-page-body tracker-log-content');
    page.append(components.pageHeader(id==='expenses'?'Expenses Log':'Food Log',id==='expenses'?'CircleDollarSign':'Utensils',logBack),body);main.replaceChildren(page);
    await renderTrackerLog(id,day,body);
  }
  async function renderTrackerLog(id,initial,full=null,nested=false){
    const all=await store.readAll();
    const lookup=(rows,day)=>find(scoreHistory.forDay(rows,day),'cutTracker',id);
    const tracker=lookup(all,initial)||find(all,'cutTracker',id);
    if(!tracker)return;
    const panel=full||dialog('Registro · '+tracker.name,{glyph:'NotebookPen',nested}),bar=n('div'),body=n('div','ui-tracker-record');
    let selected=initial;
    function select(day){selected=day;if(full)history.replaceState(null,'',logHash(id,day));draw();}
    panel.append(bar,body);
    const draw=async()=>{
      if(!cutData.validDay(selected)||selected>today()||!panel.isConnected)return;
      const day=selected;
      const rows=await store.readAll(),local=lookup(rows,day);
      if(selected!==day||!panel.isConnected)return;
      bar.replaceChildren(components.dateNavigator('Fecha',day,today(),select));
      body.replaceChildren();
      if(!local){body.append(n('p','cut-context','Este tracker no estaba configurado en esa fecha.'));return;}
      const record=values(rows,local,day);
      if(['event','food','expense'].includes(local.mode)){
        eventTracker(body,local,day,record,draw);
        if(!record.events.length)body.append(n('p','cut-context','No hay eventos registrados.'));
        return;
      }
      const value=record.value;
      body.append(n('p','',value===undefined?'Sin valor registrado':typeof value==='boolean'?value?'Sí':'No':String(value)+' '+(local.unit||'')));
      if(record.record?.at)body.append(n('small','cut-context',new Intl.DateTimeFormat('es-MX',{timeZone:'America/Mexico_City',timeStyle:'short'}).format(new Date(record.record.at))));
      if(record.record?.note)body.append(n('p','',record.record.note));
      const tools=n('div','ui-record-actions');
      tools.append(button('Editar registro',()=>trackerEdit(local,day,record,{nested:true,refresh:draw}),'Pencil'),
        button('Ver historial',()=>{location.hash='#/daily/history/'+encodeURIComponent(id)+'?end='+day;},'ChartLine'));
      if(record.record)tools.append(button('Quitar registro',()=>confirm('Quitar registro',local.name,async()=>{
        await localAction(day,()=>cutData.writeTracker(id,day,{value:null,note:null}),{undo:true});await draw();
      }),'Trash2'));
      body.append(tools);
    };
    await draw();
  }
  function quickRecords(rows,day){
    const bar=n('div','ui-quick-records');
    bar.hidden=!displayPreferences.visible('trackers');
    for(const tracker of list(rows,'cutTracker').filter(row=>['food','expense'].includes(row.mode))){
      const record=values(rows,tracker,day),add=button(tracker.name,()=>eventEditor(tracker,day,{}, {record,quick:true}),tracker.icon);
      add.append(n('span','',tracker.name));
      const group=n('div','ui-quick-record');
      group.append(add,button('Consultar registro de '+tracker.name,()=>trackerLog(tracker.id,day),'NotebookPen'));
      bar.append(group);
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
    const tile=n('div','cut-tracker');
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
    const emblem=n('span','tracker-emblem');emblem.append(icon(tracker.icon));center.replaceChildren(emblem);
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
    const amount=n('span','tracker-value');
    amount.append(n('span','',number));
    if(incremental&&target!==undefined)amount.append(n('span','tracker-target','/'+scoreUI.formatAmount(target)));
    tile.title=tracker.name+(tracker.unit?' · '+tracker.unit:'');
    amount.setAttribute('aria-label',value===undefined?'Sin registro'+(target===undefined?'':' · Umbral '+target):amount.textContent);
    tile.append(label,decrement,center,amount);
    return tile;
  }
  function trackersSection(rows,day){
    const {section,body}=subsection('trackers','Allies & Enemies','Activity','#5D24DD',0,null,'',
      'Toca el icono para registrar. Mantén pulsado el icono o toca el nombre para editar.',
      ()=>{location.hash='#/forge/trackers?from=home';});
    body.classList.add('trackers-body');body.append(quickRecords(rows,day));
    const trackers=list(rows,'cutTracker').filter(tracker=>!['food','expense'].includes(tracker.mode));
    const grid=n('div','cut-tracker-grid');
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
      const tools=n('div','ui-toolbar');
      if(!task.done)tools.append(components.action('Move to Future Tasks',busy(null,async()=>{
        await taskRecords.leaveToday(task.id,day,true);close();
      }),'CalendarPlus'));
      tools.append(components.action('Eliminar tarea',()=>confirm('Eliminar tarea',task.name,async()=>{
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
    const roleRow=role=>({id:'role-'+role,role,name:dailyPlan.recordFor(rows,role,day)?.text||'',done:dailyPlan.recordFor(rows,role,day)?.completed===true});
    const [transformation,task1,task2]=roleTasks.map(roleRow);
    const orderRow=fact(rows,'cutReview','todo-order',day);
    const base=[{id:'morning',divider:true},transformation,task1,{id:'afternoon',divider:true},task2,{id:'anytime',divider:true},...tasks,{id:'done',divider:true}];
    let ordered=[...(orderRow?.order||[]).map(id=>base.find(item=>item.id===id)).filter(Boolean),...base.filter(item=>!orderRow?.order.includes(item.id))];
    const {section,body}=subsection('todo',"Today's To-Do",'ListTodo','#1E90FF',base.filter(r=>r.done).length,base.filter(r=>!r.divider).length,'',
      'Arrastra tareas y divisores. Los tres objetivos enlazados conservan el mismo registro de Objectives.');
    body.classList.add('cut-todo-body');
    const stack=n('div','cut-todo');
    for(const item of ordered){
      const row=n('div',item.divider?'cut-divider':'cut-task lists-entry');row.dataset.itemId=item.id;
      if(item.divider){
        const [,label,glyph]=dividers.find(divider=>divider[0]===item.id);
        const rule=n('span','cut-divider-rule');rule.setAttribute('aria-hidden','true');
        row.append(icon(glyph),n('strong','',label),rule);
      }
      else{
        row.dataset.done=String(item.done);
        const title=item.role?dailyPlan.label(item.role):item.name;
        const toggle=button((item.done?'Desmarcar ':'Completar ')+title,null,item.done?'CircleCheck':'Circle');
        toggle.onclick=busy(toggle,()=>item.role?dailyPlan.write(item.role,day,{value:!item.done}):taskRecords.toggle(item.id,day,!item.done));
        toggle.classList.add('lists-check','plan-complete');toggle.setAttribute('aria-pressed',String(item.done));
        const open=()=>{
          if(!item.role){todoEdit(day,item,null,item.scope==='strategic'&&!item.done&&day===today(),false,true);return;}
          document.querySelector('.daily-plan-block').open=true;
          document.querySelector('.daily-plan-row[data-role="'+item.role+'"] .plan-edit').click();
        };
        const label=item.role?[title,item.name].filter(Boolean).join(' · '):taskText(item);
        const name=item.scope==='permanent'?n('span','',label):button(label,open);
        name.className='lists-entry-text cut-task-name';
        row.append(toggle,name);
        const rewards=n('div','cut-task-rewards');
        if(item.role){
          const r=dailyPlan.rewardsFor(dailyPlan.recordFor(rows,item.role,day))||scoreEngine.defaultRewards(item.role,day,rows);
          for(const entry of [r.base,...r.additional])reward(rewards,{...entry,points:entry.score,gold:entry.gem==='gold'?1:0,normal:entry.gem==='normal'},true);
        }else for(const entry of item.rewards)reward(rewards,entry,true);
        row.append(rewards);
        if(!item.role&&item.scope!=='permanent'){
          row.append(button('Opciones de '+title,open,'Ellipsis'));
        }
      }
      sortableRows.attach(row,{id:item.id,group:'todo',label:item.name||item.id,move:async(target,after,targetRow)=>{
        const arranged=sortableRows.relative(ordered,item.id,target,after);
        await store.change(()=>({put:[{kind:'cutReview',key:key('cutReview','todo-order',day),id:'todo-order',day,reviewed:false,order:arranged.map(r=>r.id)}]}));
        ordered=arranged;
        sortableRows.moveElement(row,targetRow,after);
      },onError:e=>showError(body,e)});
      stack.append(row);
    }
    const tools=n('div','cut-section-title cut-todo-tools'),add=addTaskButton(()=>todoEdit(day));
    tools.append(add);body.append(stack,tools);
    return section;
  }
  function addTaskButton(action){
    const control=button('Add Task',action,'Plus');
    control.classList.add('ui-add-task');control.prepend(n('span','','Add Task'));
    return control;
  }
  function reserveSection(rows,kind){
    const tasks=list(rows,'cutTask').filter(item=>item.reserve?.kind===kind&&!item.deleted&&!item.done);
    const section=n('details','cut-section task-reserve'),body=n('div','cut-body cut-todo-body');
    const title=kind==='due'?'Due Tasks':'Future Tasks';
    components.homeDisclosure(section,kind+'-tasks');
    components.disclosure(section,{title,glyph:kind==='due'?'Clock':'CalendarPlus',
      color:kind==='due'?'var(--color-due-tasks)':'var(--color-future-tasks)',total:tasks.length,countOnly:true,
      help:()=>helpCenter.contextual(kind+'-tasks')});
    const day=today();
    section.append(body);
    for(const task of tasks){
      const row=n('div','cut-task lists-entry');row.dataset.itemId=task.id;
      const done=button('Completar '+task.name,busy(null,()=>taskRecords.toggle(task.id,day,true)),'Circle');done.className='lists-check';
      const title=button(taskText(task),()=>todoEdit(day,task));title.className='cut-task-name lists-entry-text';
      const awards=n('div','cut-task-rewards');
      for(const rule of task.reserveRewards||task.rewards)reward(awards,rule,true);
      row.append(done,title,awards,button('Restablecer en Today',()=>todoEdit(day,task,null,true),'RotateCcw'),
        button('Descartar',()=>confirm('Descartar tarea',task.name,()=>taskRecords.retire(task.id,day)),'X'));
      sortableRows.attach(row,{id:task.id,group:kind,label:task.name,move:(target,after)=>taskRecords.reorder(tasks.map(t=>t.id),task.id,target,after).then(draw),
        onError:error=>showError(body,error)});
      body.append(row);
    }
    if(kind==='future'){
      const actions=n('div','cut-section-title cut-todo-tools');
      actions.append(addTaskButton(()=>todoEdit(day,{reserve:{kind:'future'}})));body.append(actions);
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
    const root=n('section','cut-home');
    const objectives=host.querySelector(':scope>.daily-modules');host.append(root);if(objectives)root.append(objectives);mount={root,day};await draw();
  }
  window.addEventListener('gamify-daily-changed',()=>draw().catch(e=>showError(mount?.root||document.body,e)));
  window.addEventListener('gamify-challenges-changed',()=>draw().catch(e=>showError(mount?.root||document.body,e)));
  return {mountHome,trackerLog,isLogRoute,mountLog,logBack,restoreLogOrigin,editTask:todoEdit,revealTask:id=>{taskToReveal=id;}};
})();
