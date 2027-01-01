'use strict';
window.challengeData=(()=>{
 const {store,today,validDay,validId,validCategory,require}=cutData;
 const definitions={
  discovery:[
   ['adventure','Adventure','Compass','Una aventura real','Salir del entorno habitual con una experiencia realizable.'],
   ['experiment','Experiment','FlaskConical','Una hipótesis comprobable','Proponer una prueba breve con una observación verificable.'],
   ['challenge','Challenge','Target','Una prueba de habilidad','Elegir una dificultad viable con un criterio de éxito observable.'],
   ['break-pattern','Break the Pattern','Shuffle','Una variación deliberada','Cambiar un patrón concreto para descubrir qué pasa.'],
   ['exploration','Exploration','Map','Un descubrimiento','Explorar un lugar, actividad o perspectiva poco familiar.'],
   ['transformation','Transformation','Sparkles','Un cambio tangible','Conseguir un cambio visible que sirva al propósito actual.'],
   ['character','Character Mission','Flag','Una misión de personaje','Conectar la experiencia real con una categoría y su personaje.'],
   ['mystery','Mystery','CircleHelp','Una revelación progresiva','Mostrar tiempo, restricciones y condiciones antes de aceptar. Revelar pasos gradualmente.']
  ],
  ignition:[
   ['surprise','Surprise Me','Sparkles','Una vía inesperada','Elegir un mecanismo adecuado. No anunciar la estrategia por adelantado.'],
   ['clock','Against the Clock','Timer','Una ventana breve','Dar un objetivo concreto y opción de temporizador sin penalización.'],
   ['first-move','First Move','Footprints','Un primer movimiento','Proponer un movimiento físico mínimo sin exigir terminar.'],
   ['duel','Personal Duel','Swords','Una marca real o un reto simbólico','Usar una marca comprobada o un desafío simbólico. No inventar récords.'],
   ['experiment','Experiment','FlaskConical','Una hipótesis breve','Convertir el bloqueo en una prueba con una observación concreta.'],
   ['alternative','Alternative Route','Route','Otra vía al propósito','Eliminar fricción al cambiar la forma de empezar.'],
   ['reality','Reality Check','CircleHelp','Una comprobación de realidad','Hacer preguntas breves que contrasten prioridades sin culpa.'],
   ['commitment','Commitment','Handshake','Un compromiso voluntario','Concretar un compromiso y una condición externa solo si existe y se autoriza. No contactar a nadie.'],
   ['play','Play Mode','Gamepad2','Una dinámica lúdica','Definir un juego breve fuera de pantalla con una regla clara.'],
   ['resistance','Break Resistance','Zap','Un obstáculo específico','Cambiar una condición material o una decisión para facilitar el inicio.']
  ]
 };
 const configKey='challenge:config', challengeKey=id=>'challenge:'+id, requestKey=id=>'donna-request:'+id;
 const kinds=['challenge','challengeConfig','donnaRequest'];
 const statuses=['proposed','saved','accepted','running','completed','cancelled'];
 const transport=['draft','pending','sent','waiting','received','error','cancelled'];
 const requestTypes=['discovery.generate','ignition.generate','proposal.revise','proposal.alternative'];
 const outcomes=['none','started','finished'];
 const timestamp=()=>new Date().toISOString();
 const time=value=>typeof value==='string'&&Number.isFinite(Date.parse(value));
 const str=(v,max=3000,needed=false)=>typeof v==='string'&&v.length<=max&&(!needed||v.trim().length>0);
 const categoryIds=v=>Array.isArray(v)&&v.length<=27&&new Set(v).size===v.length&&v.every(validCategory);
 const minutes=v=>v===null||Number.isInteger(v)&&v>=1&&v<=1440;
 const texts={title:150,purpose:700,description:4000,success:1200,start:600,startCriterion:600,alternative:1400,requirements:1400,character:140};
 const params={purpose:700,restrictions:1400,blocker:1200,context:1400,change:1200};
 const labels={proposed:'Propuesta',saved:'Guardada',accepted:'Aceptada',running:'En ejecución',completed:'Completada',cancelled:'Cancelada',
  draft:'Borrador',pending:'Pendiente de envío',sent:'Enviada',waiting:'Esperando respuesta',received:'Recibida',error:'Error'};
 const defaults=()=>({key:configKey,kind:'challengeConfig',proactive:1,rewards:[],modes:Object.fromEntries(
  Object.entries(definitions).map(([family,rows])=>[family,rows.map(([id,name,icon,description,instructions])=>({id,name,icon,description,instructions}))]))});
 const config=rows=>rows.find(row=>row.key===configKey)||defaults();
 const modeName=(rows,family,id)=>config(rows).modes[family]?.find(m=>m.id===id)?.name||id;
 const rowsOf=rows=>rows.filter(r=>r.kind==='challenge');
 const requestsOf=rows=>rows.filter(r=>r.kind==='donnaRequest');
 const fields=(obj,schema)=>obj&&Object.keys(schema).every(k=>str(obj[k],schema[k]));
 function rewardsValid(items){
  return Array.isArray(items)&&items.length<=27&&new Set(items.map(r=>r.id)).size===items.length&&items.every(r=>r&&validId(r.id)&&validCategory(r.categoryId)&&
   Number.isFinite(r.points)&&r.points>=0&&r.penalty===0&&typeof r.normal==='boolean'&&[0,1].includes(r.gold));
 }
 function validContent(row){
  return fields(row,texts)&&str(row.title,150,true)&&str(row.description,4000,true)&&str(row.success,1200,true)&&
   row.family in definitions&&str(row.modeId,60,true)&&categoryIds(row.categories)&&minutes(row.minutes)&&
   Array.isArray(row.steps)&&row.steps.length<=25&&row.steps.every(s=>str(s,500,true))&&
   (row.family!=='ignition'||str(row.start,600,true)&&str(row.startCriterion,600,true))&&(row.modeId!=='mystery'||row.minutes!==null&&str(row.requirements,1400,true))&&Array.isArray(row.suggestions)&&row.suggestions.length<=27&&
   row.suggestions.every(r=>r&&validCategory(r.categoryId)&&Number.isFinite(r.points)&&r.points>=0);
 }
 function validate(row){
  if(row.discarded===true){
   const request=row.kind==='donnaRequest';
   require(validId(row.id)&&row.key===(request?requestKey(row.id):challengeKey(row.id))&&row.state==='cancelled'&&
    time(row.createdAt)&&Object.hasOwn(definitions,row.family)&&
    (request?requestTypes.includes(row.type):row.kind==='challenge'&&
     (!row.requestId||validId(row.requestId))&&typeof row.proactive==='boolean'),'Recibo de descarte inválido');
   return;
  }
  if(row.kind==='challengeConfig'){
   require(row.key===configKey&&Number.isInteger(row.proactive)&&row.proactive>=0&&row.proactive<=5&&rewardsValid(row.rewards),'Configuración Challenges inválida');
   for(const [family,items] of Object.entries(definitions)){
    const list=row.modes?.[family];
    require(Array.isArray(list)&&list.length===items.length&&new Set(list.map(m=>m.id)).size===items.length&&
     list.every(m=>items.some(([id])=>id===m.id)&&str(m.name,80,true)&&str(m.icon,60,true)&&str(m.description,600)&&str(m.instructions,1600,true)),'Modalidad inválida');
   }
  }else if(row.kind==='donnaRequest'){
   require(validId(row.id)&&row.key===requestKey(row.id)&&requestTypes.includes(row.type)&&row.family in definitions&&transport.includes(row.state)&&
    time(row.createdAt)&&validDay(row.day)&&categoryIds(row.categories)&&minutes(row.minutes)&&fields(row,params)&&str(row.modeId,60)&&
    (row.previous===null||validId(row.previous))&&(!row.publishedAt||time(row.publishedAt))&&
    (!row.link||dailyPlan.identity(row.link.role)&&validDay(row.link.day)),'Solicitud Donna inválida');
   if(row.family==='ignition'&&row.type==='ignition.generate'&&row.state!=='draft')require(str(row.blocker,1200,true),'Describe qué se está atorando');
  }else{
   require(validId(row.id)&&row.key===challengeKey(row.id)&&validContent(row)&&statuses.includes(row.state)&&time(row.createdAt)&&
    (row.day===null||validDay(row.day))&&rewardsValid(row.rewards)&&
    (!row.requestId||validId(row.requestId))&&(!row.dataAt||time(row.dataAt))&&
    (!row.destination||row.destination.type==='task'&&validId(row.destination.id)&&validDay(row.destination.day)||
     row.destination.type==='objective'&&validDay(row.destination.day)&&dailyPlan.identity(row.destination.role))&&
    [row.startedAt,row.completedAt,row.observedAt,row.timerUntil].every(v=>!v||time(v))&&
    (!row.outcome||outcomes.includes(row.outcome))&&
    (!row.feedback||['interest','enjoyment','utility'].every(k=>row.feedback[k]===null||
      Number.isInteger(row.feedback[k])&&row.feedback[k]>=1&&row.feedback[k]<=5)&&str(row.feedback.comment,1000))&&
    Number.isInteger(row.revealed)&&row.revealed>=0&&row.revealed<=Math.max(1,row.steps.length),'Desafío inválido');
   if(row.previousObjective){
    const role=row.destination?.role;
    require(role&&dailyPlan.identity(role),'Objetivo anterior inválido');
    const previous=dailyPlan.newDay(row.destination.day);
    previous.objectives[role]=row.previousObjective;dailyPlan.validateDay(previous);
   }
  }
 }
 const notify=()=>window.dispatchEvent(new Event('gamify-challenges-changed'));
 function minimized(row){
  const common={key:row.key,kind:row.kind,id:row.id,family:row.family,state:'cancelled',createdAt:row.createdAt,discarded:true};
  return row.kind==='donnaRequest'?{...common,type:row.type}:{...common,requestId:row.requestId||null,proactive:Boolean(row.proactive)};
 }
 function unused(rows,row){
  return row.kind==='challenge'&&row.state==='cancelled'&&!row.discarded&&!row.acceptedAt&&!row.startedAt&&!row.destination&&!row.completedAt&&
   !requestsOf(rows).some(r=>r.previous===row.id&&!['received','cancelled'].includes(r.state));
 }
 async function cleanDiscarded(){
  const count=await store.change(rows=>{
   const put=[];
   for(const row of rows){
    if(unused(rows,row)||row.kind==='donnaRequest'&&row.state==='cancelled'&&!row.discarded){
     const next=minimized(row);validate(next);put.push(next);
    }else if(row.kind==='challenge'&&row.state==='cancelled'&&row.previousObjective){
     const next={...row};delete next.previousObjective;put.push(next);
    }
   }
   return {put,result:put.length};
  });
  if(count)notify();
 }
 async function change(fn,notifyUi=true){
  const result=await store.change(fn);if(notifyUi)notify();return result;
 }
 async function saveConfig(row){validate(row);return change(()=>({put:[row]}));}
 function draft(family,link=null){
  return {key:'',kind:'donnaRequest',id:crypto.randomUUID(),family,type:family+'.generate',state:'draft',createdAt:timestamp(),day:today(),
   categories:[],modeId:family==='ignition'?'surprise':'',minutes:family==='ignition'?5:null,previous:null,link,
   ...Object.fromEntries(Object.keys(params).map(k=>[k,'']))};
 }
 async function saveRequest(request,queue=false){
  return change(rows=>{
   const prior=rows.find(r=>r.key===requestKey(request.id));
   require(!prior||prior.state==='draft','La solicitud ya fue procesada');
   const row={...request,key:requestKey(request.id),state:queue?'pending':'draft'};
   validate(row);
   return {put:[row],result:row};
  },queue);
 }
 async function requestState(id,state){
  return change(rows=>{
   const row=rows.find(r=>r.key===requestKey(id));
   if(!row||['received','cancelled'].includes(row.state))return {};
   const next=state==='cancelled'?minimized(row):{...row,state};
   validate(next);return {put:[next]};
  });
 }
 function state(row,rows){
  if(row.state==='cancelled'||!row.destination)return row.state;
  const d=row.destination;
  const fact=d.type==='objective'?dailyPlan.recordFor(rows,d.role,d.day):rows.find(r=>r.kind==='cutTask'&&r.id===d.id);
  if(d.type==='objective'&&fact?.challengeId!==row.id||d.type==='task'&&(!fact||fact.deleted))return 'cancelled';
  const done=d.type==='objective'?fact.completed===true:fact.done===true;
  return done?'completed':row.state;
 }
 async function edit(id,patch){
  return change(rows=>{
   const row=rows.find(r=>r.key===challengeKey(id));
   require(row&&row.state!=='cancelled','Desafío no disponible');
   const allowed=['categories','minutes','steps','modeId',...Object.keys(texts)];
   const next={...row};
   for(const key of allowed)if(Object.hasOwn(patch,key))next[key]=patch[key];
   next.revealed=Math.min(next.revealed,Math.max(1,next.steps.length));
   if(['proposed','saved'].includes(row.state)&&Object.hasOwn(patch,'rewards'))next.rewards=patch.rewards;
   validate(next);return {put:[next]};
  });
 }
 function objectiveEntry(row,role){
  const baseCategory=row.categories[0]||scoreEngine.defaultRewards(role,today(),[]).base.categoryId;
  const rewards=[...row.rewards].flatMap(r=>r.normal&&r.gold?[{...r,gold:0},{...r,id:r.id+'-gold',points:0,normal:false}]:[r]);
  const convert=r=>({categoryId:r.categoryId,score:r.points,penalty:0,gem:r.gold?'gold':r.normal?'normal':null});
  const [first,...rest]=rewards;
  return {text:row.title+' — '+row.description,nextStep:row.start||row.steps[0]||'',completed:null,challengeId:row.id,
   rewards:{base:first?convert(first):{categoryId:baseCategory,score:0,penalty:0,gem:null},
    additional:rest.map((r,i)=>({...convert(r),id:'challenge-extra-'+i}))}};
 }
 async function accept(id,type,role=null,expected=null){
  const day=today();
  return scoreEngine.mutate(day,()=>change(rows=>{
   const row=rows.find(r=>r.key===challengeKey(id));
   require(row&&['saved','proposed'].includes(row.state),'La propuesta ya tiene destino');
   const next={...row,state:'accepted',acceptedAt:timestamp(),destination:null},put=[next];
   if(type==='objective'){
    require(row.family==='discovery'&&dailyPlan.identity(role),'Selecciona un objetivo de hoy');
    const record=rows.find(r=>r.key===dailyPlan.dayKey(day))||dailyPlan.newDay(day);
    const previous=record.objectives[role];
    require(previous.completed!==true&&!previous.challengeId,'Este objetivo está completado o vinculado. Elige otro destino.');
    require(JSON.stringify(previous)===expected,'El objetivo cambió. Revisa de nuevo el reemplazo.');
    next.destination={type,role,day};next.previousObjective=previous;
    record.objectives={...record.objectives,[role]:objectiveEntry(row,role)};
    dailyPlan.validateDay(record);put.push(record);
   }else if(type==='task'){
    require(row.family==='discovery','Selecciona otro destino');
    const task={kind:'cutTask',key:'cutTask:'+id,id,scope:'single',day,name:row.title,description:row.description,done:false,
     inJournal:false,moves:[],rewards:row.rewards,optionalChallenge:true,order:Math.max(0,...rows.filter(r=>r.kind==='cutTask').map(r=>r.order))+1};
    require(!rows.some(r=>r.key===task.key),'La tarea ya está vinculada');
    cutData.validateRecord(task,rows);put.push(task);next.destination={type,id,day};
   }else require(type==='independent','Destino inválido');
   validate(next);return {put};
  }));
 }
 async function transition(id,action,value){
  const current=await store.get(challengeKey(id));require(current,'Desafío no disponible');
  const date=current.destination?.day||current.day||today();
  if(['complete','undo'].includes(action)&&current.destination){
   require(current.state!=='cancelled','El desafío está cancelado');
   const d=current.destination;
   if(d.type==='objective')return dailyPlan.write(d.role,d.day,{value:action==='complete'?true:null,challengeId:id});
   const task=await store.get('cutTask:'+d.id);
   require(task&&!task.deleted,'La tarea vinculada ya no está disponible');
   return taskRecords.toggle(d.id,task.day||today(),action==='complete');
  }
  const update=()=>change(rows=>{
   const row=rows.find(r=>r.key===challengeKey(id)),s=state(row,rows);
   if(s==='cancelled')return {};
   const next={...row},put=[next];
   if(action==='save'){require(s==='proposed'||s==='saved','Ya aceptado');next.state='saved';}
   if(action==='start'){
    require(row.family==='ignition'||['accepted','running'].includes(s),'Acepta el desafío primero');
    if(s==='running'||s==='completed')return {};
    next.state='running';next.startedAt=timestamp();
    if(row.family==='ignition'&&s==='saved')next.acceptedAt=timestamp();
   }
    if(action==='complete'){
    if(s==='completed')return {};
    require(['accepted','running'].includes(s),'Acepta el desafío primero');
    next.state='completed';next.day=row.day||today();next.completedAt=timestamp();
   }
   if(action==='undo'){
    if(s!=='completed')return {};
    next.state=row.startedAt?'running':'accepted';next.completedAt=null;next.day=null;
   }
   if(action==='outcome'){
    require(row.family==='ignition'&&row.startedAt&&outcomes.includes(value),'Inicia la intervención primero');
    next.outcome=value;next.observedAt=timestamp();
    next.state=value==='finished'?'completed':'running';
    next.completedAt=value==='finished'?(row.completedAt||timestamp()):null;
    next.day=value==='finished'?(row.day||today()):null;
    next.timerUntil=null;
   }
   if(action==='timer'){
    require(row.family==='ignition'&&s==='running'&&(value===null||minutes(value)&&value>0),'Temporizador inválido');
    next.timerUntil=value?new Date(Date.now()+value*60000).toISOString():null;
   }
   if(action==='reveal')next.revealed=Math.min(Math.max(1,row.steps.length),row.revealed+1);
   if(action==='feedback'){require(row.family==='discovery'&&s==='completed','Completa el desafío primero');next.feedback=value;}
   if(action==='cancel'){
    next.state='cancelled';next.timerUntil=null;
    if(row.destination?.type==='objective'&&s!=='completed'){
     const d=row.destination,record=rows.find(r=>r.key===dailyPlan.dayKey(d.day));
     if(record?.objectives[d.role]?.challengeId===id){
      const restored=d.day===today()?row.previousObjective:dailyPlan.newDay(d.day).objectives[d.role];
      put.push({...record,objectives:{...record.objectives,[d.role]:restored}});
     }
    }
    if(row.destination?.type==='task'){
     const d=row.destination,task=rows.find(r=>r.key==='cutTask:'+d.id),closed=rows.find(r=>r.key==='closed:'+d.day);
     if(task&&!task.done){
      put.push({...task,deleted:true});
      if(closed)put.push({...closed,needsResult:true,tasks:closed.tasks.filter(t=>t.id!==d.id)});
     }
    }
    delete next.previousObjective;
    if(unused(rows,next))put[0]=minimized(next);
   }
   validate(put[0]);return {put};
  });
  return ['complete','undo','outcome','cancel'].includes(action)?scoreEngine.mutate(date,update,{undo:action==='undo'}):update();
 }
 return {kinds,definitions,statuses,labels,texts,draft,params,config,modeName,rowsOf,requestsOf,requestKey,challengeKey,configKey,
  validate,validContent,saveConfig,saveRequest,state,requestState,edit,accept,transition,change,cleanDiscarded};
})();
