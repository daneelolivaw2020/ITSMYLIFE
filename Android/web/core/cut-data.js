'use strict';

window.cutData = (() => {
  const store = categoryRepository.daily;
  const entityKinds = ['cutBlock','cutAction','cutTracker','cutRule','cutCategory'];
  const factKinds = ['cutActionDay','cutBlockDay','cutTrackerDay','cutEvent','cutTask','cutNote','cutReview','cutTaskDay','cutManualGold','cutLevel','cutEvolution','cutBacklog','cutEvolutionCheck'];
  const allKinds = [...entityKinds,...factKinds,'cutMeta','cutGoldTime','cutClosedDay','cutPolicy'];
  const validId = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,200}$/.test(value);
  const validInstant = value=>typeof value==='string'&&Number.isFinite(Date.parse(value));
  const validDay = value => dayGemRecords.validDay(value);
  const validCategory = value => typeof value === 'string' && /^(0[1-9]|1[0-9]|2[0-7])$/.test(value);
  const text = value => String(value ?? '').trim();
  const number = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
  const find = (rows,kind,id) => rows.find(row => row.kind === kind && row.id === id);
  const list = (rows,kind) => rows.filter(row => row.kind === kind).sort((a,b) => (a.order??0)-(b.order??0) || a.id.localeCompare(b.id));
  const key = (kind,id,day) => kind+':'+id+(day?':'+day:'');
  const fact = (rows,kind,id,day) => rows.find(row=>row.key===key(kind,id,day));
  const today = () => dayGemRecords.civilDay();
  const shift = (day,days) => new Date(Date.parse(day)+days*86400000).toISOString().slice(0,10);
  const require = (ok,message) => { if(!ok) throw Error(message); };
  const relation = {action:'cutAction',block:'cutBlock',tracker:'cutTracker'};
  const modes = ['number','boolean','event','expense','food','time','description'];
  const times = ['immediate','close','next','manual','split'];
  const conditions = ['checked','threshold','units','confirmed','none','bedtime'];
  const operators = ['<','<=','=','>=','>'];
  let catalogLoad;
  async function ensure(){
    if(await store.get('cutMeta:catalog'))return;
    catalogLoad ||= fetch('data/cut03-catalog.json').then(r=>{if(!r.ok)throw Error('No se pudo abrir CORTE 03');return r.json();}).catch(e=>{catalogLoad=null;throw e;});
    const seed=await catalogLoad;
    const kinds={blocks:'cutBlock',actions:'cutAction',trackers:'cutTracker',rules:'cutRule',categories:'cutCategory'};
    const put=Object.entries(kinds).flatMap(([field,kind])=>(seed[field]||[]).map(data=>({...data,kind,key:key(kind,data.id)})));
    put.push({id:'catalog',key:'cutMeta:catalog',kind:'cutMeta',day:today(),revision:seed.revision,schema:6});
    validateRecords(put);
    await store.change(rows=>rows.some(row=>row.kind==='cutMeta')?{}:{put});
  }
  function splitSide(tracker,operator){
    if(!['number','event'].includes(tracker?.mode))return null;
    if(tracker.nature==='positive'&&['>=','>'].includes(operator))return 'minimum';
    if(tracker.nature==='negative'&&['<=','<'].includes(operator))return 'maximum';
    return null;
  }
  function applies(row,day){
    if(['cutBlock','cutAction'].includes(row.kind)&&row.enabled===false)return false;
    if(row.recurrence==='date'||row.frequency==='date')return row.date===day;
    if(row.recurrence==='weekdays'||row.frequency==='weekdays')return row.weekdays?.includes(new Date(day+'T12:00:00Z').getUTCDay())??false;
    return true;
  }
  function validateRecord(row,rows){
    if(['cutPolicy','cutClosedDay'].includes(row.kind)){scoreHistory.validate(row,rows);return;}
    if(row.kind==='cutEvolution'){characterEvolution.validate(row);return;}
    if(row.kind==='cutEvolutionCheck'){characterEvolution.validateCheck(row);return;}
    if(row.kind==='cutLevel'){characterEvolution.validateLevel(row);return;}
    if(row.kind==='cutBacklog'){require(row.key===key(row.kind,row.id)&&validId(row.id)&&text(row.text)&&typeof row.at==='string','Elemento Backlog inválido');return;}
    if(row.kind==='cutGoldTime'){
      require(typeof row.id==='string'&&row.id.startsWith(row.day+':')&&row.key==='cutGoldTime:'+row.id&&validDay(row.day)&&typeof row.at==='string'&&Number.isFinite(Date.parse(row.at)),'Hora de gema inválida');return;
    }
    require(allKinds.includes(row.kind)&&validId(row.id)&&row.key===key(row.kind,row.id,factKinds.includes(row.kind)&&!['cutEvent','cutTask','cutNote','cutManualGold'].includes(row.kind)?row.day:null),'Identidad de registro incorrecta');
    if((factKinds.includes(row.kind)&&!(row.kind==='cutTask'&&(row.scope!=='single'||row.reserve?.kind==='future'&&row.day===null)))||row.kind==='cutMeta')require(validDay(row.day),'Fecha civil inválida');
    if(row.kind==='cutMeta')require(row.id==='catalog'&&typeof row.revision==='string'&&row.schema===6&&
      (row.closedThrough===undefined||validDay(row.closedThrough))&&(row.closureFrom===undefined||validDay(row.closureFrom)),'Catálogo inválido');
    if(row.kind==='cutCategory')require(validCategory(row.id)&&number(row.threshold)&&row.threshold>0,'Umbral inválido');
    if(['cutBlock','cutTracker'].includes(row.kind))require(text(row.name)&&Array.isArray(lucide[row.icon]),'Escribe un nombre y elige un icono Lucide');
    if(row.kind==='cutTracker')require(modes.includes(row.mode)&&['positive','negative'].includes(row.nature)&&validCategory(row.categoryId)&&number(row.step)&&row.step>0,'Tracker inválido');
    if(row.kind==='cutTracker'&&row.legacyBooleanThrough!==undefined)require(validDay(row.legacyBooleanThrough),'Fecha de cambio de tracker inválida');
    if(['cutBlock','cutAction'].includes(row.kind))require(row.enabled===undefined||typeof row.enabled==='boolean','Activación inválida');
    if(row.kind==='cutBlock'){
      require(/^#[a-fA-F0-9]{6}$/.test(row.color)&&Array.isArray(row.conditions)&&new Set(row.conditions.map(c=>c.id)).size===row.conditions.length&&row.conditions.every(c=>validId(c.id)&&text(c.label)),'Condiciones o color inválidos');
    }
    if(row.kind==='cutAction'){
      require(find(rows,'cutBlock',row.blockId)&&text(row.name)&&validCategory(row.categoryId)&&typeof row.required==='boolean','La acción requiere bloque y categoría');
      if(row.trackerId)require(['boolean','time'].includes(find(rows,'cutTracker',row.trackerId)?.mode),'Vincula un tracker Sí/No o de hora de sueño');
    }
    if(row.kind==='cutRule'){
      if(row.timing==='split')require(row.sourceType==='tracker'&&row.condition==='threshold'&&splitSide(find(rows,'cutTracker',row.sourceId),row.operator),'La evaluación combinada requiere un mínimo Ally o un máximo Enemy');
      const kind=relation[row.sourceType];
      require((kind?find(rows,kind,row.sourceId):row.sourceType==='objective'&&dailyPlan.identity(row.sourceId))&&validCategory(row.categoryId),'Origen o categoría de regla inválidos');
      require(conditions.includes(row.condition)&&times.includes(row.timing)&&operators.includes(row.operator)&&number(row.target)&&number(row.points)&&number(row.penalty)&&number(row.cap)&&Number.isSafeInteger(row.gold)&&row.gold>=0&&row.gold<=999&&typeof row.active==='boolean','Condición o recompensa inválida');
      if(row.sourceType==='block')require(row.timing==='manual'&&row.condition==='checked','Los bloques se resuelven mediante Apply o Deny');
      if(row.sourceType==='objective')require(row.condition==='checked'&&row.timing==='immediate','Los objetivos se evalúan al marcar y los pendientes al cierre');
      if(row.sourceType==='action'){
        const ref=find(rows,'cutAction',row.sourceId),sleep=find(rows,'cutTracker',ref.trackerId)?.mode==='time';
        require(row.timing!=='manual'&&(row.condition==='checked'||sleep&&row.condition==='bedtime'&&Number.isInteger(row.target)&&row.target<1440&&row.timing==='next'),'Acción incompatible con la condición');
      }
      if(row.sourceType==='tracker'){
        const mode=find(rows,'cutTracker',row.sourceId)?.mode;
        require(row.condition==='none'||mode==='boolean'&&row.condition==='checked'||mode==='expense'&&row.condition==='confirmed'||['event','number'].includes(mode)&&['units','threshold'].includes(row.condition),'Condición incompatible con el tipo de tracker');
        require(row.timing!=='manual','Selecciona un momento de evaluación del tracker');
      }
    }
    if(row.kind==='cutActionDay')require(typeof row.value==='boolean','Estado de acción inválido');
    if(row.kind==='cutBlockDay')require(['pending','applied','denied'].includes(row.state)&&row.conditions&&Object.entries(row.conditions).every(([id,value])=>validId(id)&&typeof value==='boolean'),'Resolución inválida');
    if(row.kind==='cutTrackerDay'){
      const tracker=find(scoreHistory.forDay(rows,row.day),'cutTracker',row.id)||rows.filter(r=>r.kind==='cutPolicy').flatMap(r=>r.rows).find(r=>r.kind==='cutTracker'&&r.id===row.id);
      const value=row.value;
      if(Object.hasOwn(row,'value'))require(
        !tracker&&(number(value)||typeof value==='boolean'||typeof value==='string'&&Boolean(text(value)))||tracker?.mode==='number'&&number(value)||tracker?.mode==='boolean'&&typeof value==='boolean'||
        tracker?.mode==='event'&&typeof value==='boolean'&&row.day<=tracker.legacyBooleanThrough||
        tracker?.mode==='description'&&typeof value==='string'&&Boolean(text(value))||
        tracker?.mode==='time'&&typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)&&validDay(value.slice(0,10))&&(value.slice(0,10)===row.day||value.slice(0,10)===shift(row.day,1)),
        'Registro de tracker inválido');
      if(row.eventAdjustment!==undefined)require((!tracker||tracker.mode==='event')&&Number.isFinite(row.eventAdjustment)&&validInstant(row.adjustedAt),'Corrección de tracker inválida');
      if(Object.hasOwn(row,'confirmed'))require(typeof row.confirmed==='boolean','Confirmación inválida');
    }
    if(row.kind==='cutManualGold')require(validCategory(row.categoryId)&&text(row.reason)&&typeof row.at==='string'&&Number.isFinite(Date.parse(row.at)),'Dorada manual inválida');
    if(row.kind==='cutTaskDay')require(typeof row.done==='boolean','Cumplimiento inválido');
    if(row.kind==='cutEvent'){
      require(text(row.description)&&validId(row.trackerId)&&number(row.amount)&&
        (row.time===null||/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(row.time))&&typeof row.necessary==='boolean','Evento inválido');
      if(row.trashFood!==undefined)require(typeof row.trashFood==='boolean','Indicador Trash Food inválido');
      if(row.at!==undefined)require(validInstant(row.at),'Fecha de captura inválida');
      if(row.voidedAt!==undefined)require(validInstant(row.voidedAt),'Fecha de borrado inválida');
      if(row.reversedAmount!==undefined)require(number(row.reversedAmount)&&row.amount>=row.reversedAmount&&validInstant(row.reversedAt),'Reversión de evento inválida');
    }
    if(row.kind==='cutTask'){
      require(['single','permanent','strategic'].includes(row.scope)&&(!row.days||row.days.every(validDay))&&(row.scope!=='strategic'||validCategory(row.categoryId)),'Ámbito de tarea inválido');
      require(text(row.name)&&typeof row.description==='string'&&Number.isFinite(row.order)&&typeof row.done==='boolean'&&Array.isArray(row.moves)&&Array.isArray(row.rewards)&&(row.inJournal===undefined||typeof row.inJournal==='boolean'),'Tarea inválida');
      require(row.moves.every(m=>validDay(m.from)&&validDay(m.to)),'Aplazamiento inválido');
      if(row.reserve)require(row.reserve.kind==='future'||row.reserve.kind==='due'&&validDay(row.reserve.day),'Reserva inválida');
      const validRewards=rewards=>Array.isArray(rewards)&&new Set(rewards.map(r=>r.id)).size===rewards.length&&rewards.every(r=>
        validId(r.id)&&validCategory(r.categoryId)&&number(r.points)&&number(r.penalty)&&Number.isSafeInteger(r.gold)&&r.gold>=0&&r.gold<=999);
      if(row.commitments)require(row.scope==='strategic'&&Object.entries(row.commitments).every(([day,rewards])=>validDay(day)&&validRewards(rewards)),'Compromiso inválido');
      if(row.reserveRewards)require(validRewards(row.reserveRewards),'Premios de reserva inválidos');
      if(row.completionRewards)require(validRewards(row.completionRewards),'Premios de ejecución inválidos');
      if(row.hiddenToday!==undefined)require(row.scope==='strategic'&&typeof row.hiddenToday==='boolean','Visibilidad de tarea inválida');
      if(row.optionalChallenge!==undefined)require(row.scope==='single'&&row.optionalChallenge===true,'Tarea de desafío inválida');
      require(new Set(row.rewards.map(r=>r.id)).size===row.rewards.length&&row.rewards.every(r=>validId(r.id)&&validCategory(r.categoryId)&&number(r.points)&&number(r.penalty)&&Number.isSafeInteger(r.gold)&&r.gold>=0&&r.gold<=999),'Premio de tarea inválido');
    }
    if(row.kind==='cutNote')require(text(row.text)&&['note','reflection','obstacle','event','morning-reflection','evening-reflection','insight','emotion','resistance','decision','observation','experience'].includes(row.type),'Nota inválida');
    if(row.kind==='cutReview')require(typeof row.reviewed==='boolean','Revisión inválida');
  }
  function validateRecords(rows){for(const row of rows.filter(r=>allKinds.includes(r.kind)))validateRecord(row,rows);}
  async function save(kind,data){
    require(entityKinds.includes(kind),'Tipo de configuración inválido');
    const id=data.id||crypto.randomUUID();
    return scoreEngine.changeConfiguration(rows=>{
      const row={...find(rows,kind,id),...data,id,kind,key:key(kind,id)};
      if(kind==='cutTracker'&&find(rows,kind,id)?.mode!==row.mode)require(!rows.some(r=>r.kind==='cutTrackerDay'&&r.id===id||r.kind==='cutEvent'&&r.trackerId===id),'El tracker ya tiene registros de ese tipo');
      validateRecords([...rows.filter(r=>r.key!==row.key&&entityKinds.includes(r.kind)),row]);
      return {put:[row],result:row};
    });
  }
  async function remove(kind,id){
    require(entityKinds.includes(kind)&&kind!=='cutCategory','Tipo de eliminación inválido');
    return scoreEngine.changeConfiguration(rows=>{
      const target=find(rows,kind,id);if(!target)return {};
      const actions=rows.filter(r=>r.kind==='cutAction'&&(kind==='cutAction'&&r.id===id||kind==='cutBlock'&&r.blockId===id));
      const ids=new Set(actions.map(r=>r.id));
      const replacement=kind==='cutTracker'?rows.filter(r=>r.kind==='cutAction'&&r.trackerId===id).map(r=>({...r,trackerId:null})):[];
      const detached=new Set(replacement.map(r=>r.id));
      const rules=rows.filter(r=>r.kind==='cutRule'&&(r.sourceType==='action'&&(ids.has(r.sourceId)||r.condition==='bedtime'&&detached.has(r.sourceId))||relation[r.sourceType]===kind&&r.sourceId===id));
      return {remove:[target,...actions,...rules].map(r=>r.key),put:replacement};
    });
  }
  async function reorder(kind,id,target,after,group=null){
    return scoreEngine.changeConfiguration(rows=>{const items=list(rows,kind).filter(row=>!group||row.blockId===group);
      const ordered=sortableRows.relative(items,id,target,after);
      return {put:ordered.map((row,order)=>({...row,order:group?order:order+1}))};
    });
  }
  function eventAmount(event){
    return dailyEngine.add(event.amount,-(event.reversedAmount||0));
  }
  function values(rows,tracker,day){
    if(!tracker)return {value:undefined,recorded:false,events:[]};
    const record=fact(rows,'cutTrackerDay',tracker.id,day);
    const events=rows.filter(row=>row.kind==='cutEvent'&&row.trackerId===tracker.id&&row.day===day)
      .sort((a,b)=>(a.time||'').localeCompare(b.time||'')||(a.at||'').localeCompare(b.at||'')||a.id.localeCompare(b.id));
    const activeEvents=events.filter(event=>!event.voidedAt);
    const rawTotal=activeEvents.reduce((sum,event)=>dailyEngine.add(sum,eventAmount(event)),0);
    let value=record?.value;
    let legacyValue;
    if(tracker.mode==='event'){
      legacyValue=typeof value==='boolean'?value:undefined;
      value=activeEvents.length||record?.eventAdjustment!==undefined
        ?Math.max(0,dailyEngine.add(rawTotal,record?.eventAdjustment??0)):undefined;
    }else if(tracker.mode==='expense'){
      value=activeEvents.length?rawTotal:record?.confirmed===true?0:undefined;
    }
    const recorded=value!==undefined||legacyValue!==undefined||activeEvents.length>0||record?.confirmed!==undefined;
    return {record,value,events,activeEvents,rawTotal,legacyValue,recorded};
  }
  const clockFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Mexico_City',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  function eventRow(tracker,day,entry,previous){
    return {...previous,kind:'cutEvent',key:key('cutEvent',entry.id),id:entry.id,trackerId:tracker.id,day,
      time:entry.time||null,description:text(entry.description||tracker.name),amount:entry.amount,
      necessary:entry.necessary??previous?.necessary??false,...(tracker.mode==='food'&&(entry.trashFood!==undefined||previous?.trashFood!==undefined)?{trashFood:entry.trashFood??previous?.trashFood}:{}),at:previous?.at||new Date().toISOString()};
  }
  function trackerForDate(rows,id,day){
    const tracker=find(scoreHistory.forDay(rows,day),'cutTracker',id);
    require(tracker&&validDay(day)&&day<=today(),'Tracker o fecha inválidos');
    return tracker;
  }
  function bumpTracker(id,day,direction){
    require(direction===1||direction===-1,'Incremento inválido');
    return store.change(rows=>{
      const tracker=trackerForDate(rows,id,day);
      if(tracker.mode==='number')return trackerChanges(rows,tracker,day,{delta:direction*tracker.step});
      require(tracker.mode==='event','El tracker no acepta incrementos');
      if(direction>0){
        const event=eventRow(tracker,day,{id:crypto.randomUUID(),amount:tracker.step,time:day===today()?clockFormat.format(new Date()):null});
        validateRecord(event,rows);
        return {put:[event]};
      }
      const {record,value,activeEvents}=values(rows,tracker,day);
      if(!value)return {};
      const now=new Date().toISOString();
      const newest=[...activeEvents].sort((a,b)=>(b.at||day+'T'+(b.time||'00:00')).localeCompare(a.at||day+'T'+(a.time||'00:00'))||b.id.localeCompare(a.id));
      let remaining=Math.min(value,tracker.step);
      const put=[];
      for(const event of newest){
        const reduction=Math.min(eventAmount(event),remaining);
        if(reduction<=0)continue;
        put.push({...event,reversedAmount:dailyEngine.add(event.reversedAmount||0,reduction),reversedAt:now});
        remaining=dailyEngine.add(remaining,-reduction);
        if(!remaining)break;
      }
      if(remaining>0&&record?.eventAdjustment>0){
        const eventAdjustment=Math.max(0,dailyEngine.add(record.eventAdjustment,-remaining));
        put.push({...record,eventAdjustment,adjustedAt:now});
      }
      return {put};
    });
  }
  function clearEventDay(id,day){
    return store.change(rows=>{
      const tracker=trackerForDate(rows,id,day);
      require(tracker.mode==='event','El tracker no admite este borrado');
      const {activeEvents}=values(rows,tracker,day);
      const change=trackerChanges(rows,tracker,day,{value:null,note:null});
      const voidedAt=new Date().toISOString();
      return {...change,put:[...(change.put||[]),...activeEvents.map(event=>({...event,voidedAt}))]};
    });
  }
  function trackerChanges(rows,tracker,day,patch){
    const id=tracker.id,previous=fact(rows,'cutTrackerDay',id,day);
    const row={...previous,kind:'cutTrackerDay',key:key('cutTrackerDay',id,day),id,day};
    if(Object.hasOwn(patch,'delta')){
      require(tracker.mode==='number','El tracker no es numérico');
      if(row.value===undefined&&patch.delta<0)return {};
      row.value=Math.max(0,dailyEngine.add(row.value??0,patch.delta));
    }
    for(const field of ['value','note','confirmed']){
      if(!Object.hasOwn(patch,field))continue;
      if(field==='value'&&tracker.mode==='event'){
        if(patch.value===null){delete row.eventAdjustment;delete row.adjustedAt;}
        else{
          require(number(patch.value),'Escribe una cantidad válida');
          const state=values(rows,tracker,day);
          if(patch.value!==state.value){
            row.eventAdjustment=dailyEngine.add(patch.value,-state.rawTotal);
            row.adjustedAt=new Date().toISOString();
          }
        }
      }else if(patch[field]===null||field==='note'&&!text(patch[field]))delete row[field];
      else row[field]=patch[field];
    }
    validateRecord(row,rows);
    const fields=['value','note','confirmed','eventAdjustment'];
    if(!fields.some(field=>Object.hasOwn(row,field)))return previous?{remove:[row.key]}:{};
    if(previous&&fields.every(field=>previous[field]===row[field]))return {};
    if(previous?.value!==row.value||previous?.confirmed!==row.confirmed||!previous)row.at=new Date().toISOString();
    return {put:[row]};
  }
  function writeTracker(id,day,patch){
    return store.change(rows=>trackerChanges(rows,trackerForDate(rows,id,day),day,patch));
  }
  function writeEvent(id,day,entry){
    return store.change(rows=>{
      const tracker=find(scoreHistory.forDay(rows,day),'cutTracker',id),eid=entry.id||crypto.randomUUID(),previous=find(rows,'cutEvent',eid);
      require(tracker&&['event','expense','food'].includes(tracker.mode)&&validDay(day)&&day<=today()&&(!previous||previous.trackerId===id&&previous.day===day),'Evento fuera de la fecha o el tracker');
      const row=eventRow(tracker,day,{...entry,id:eid},previous);
      require(!previous?.voidedAt,'El evento ya fue borrado');
      validateRecord(row,rows);
      require(tracker.mode==='food'||row.amount>0,'Indica un importe o cantidad mayor que cero');
      if(previous&&['amount','necessary','trashFood','time','description'].every(field=>previous[field]===row[field]))return {result:previous};
      const reset=tracker.mode==='expense'?unconfirm(rows,id,day):[];
      return {put:[row,...reset],result:row};
    });
  }
  function unconfirm(rows,id,day){
    const record=fact(rows,'cutTrackerDay',id,day);
    if(!record||record.confirmed!==true)return [];
    return [{...record,confirmed:false}];
  }
  function eraseEvent(id){
    return store.change(rows=>{
      const row=find(rows,'cutEvent',id);
      if(!row)return {};
      const tracker=find(scoreHistory.forDay(rows,row.day),'cutTracker',row.trackerId);
      if(tracker?.mode==='event')return row.voidedAt?{}:{put:[{...row,voidedAt:new Date().toISOString()}]};
      return {remove:[row.key],put:tracker?.mode==='expense'?unconfirm(rows,row.trackerId,row.day):[]};
    });
  }
  return {store,ensure,splitSide,allKinds,validateRecord,validateRecords,key,find,list,fact,validDay,validCategory,validId,today,shift,require,text,applies,save,remove,reorder,values,eventAmount,bumpTracker,clearEventDay,writeTracker,writeEvent,eraseEvent};
})();
