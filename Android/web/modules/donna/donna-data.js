'use strict';
window.donnaData=(()=>{
 const zone='America/Mexico_City',input='itsmylife.donna.input',output='itsmylife.donna.output';
 const {today,shift,list,values,fact,validCategory,validDay}=cutData;
 const iso=value=>typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/.test(value)&&Number.isFinite(Date.parse(value));
 const member=(value,max)=>typeof value==='string'&&value.length<=max&&value.trim();
 const authorizedText=value=>typeof value==='string'?value:undefined;
 function messages(raw){
  const envelope=typeof raw==='string'?JSON.parse(raw):raw;
  if(envelope?.schema!==output||!Array.isArray(envelope.messages))throw Error('Respuesta Donna no válida.');
  const byId=new Map();
  for(const m of envelope.messages){
   if(!member(m?.id,128)||!['auto','manual'].includes(m.mode)||
      (m.mode==='auto'?!['08:00','14:00','17:00','22:00'].includes(m.slot):m.slot!==null)||
      !iso(m.createdAt)||m.sourcePublishedAt!==null&&!iso(m.sourcePublishedAt)||!validDay(m.day)||
      (m.title!=null&&(typeof m.title!=='string'||m.title.length>180))||typeof m.body!=='string'||!m.body.trim())throw Error('Mensaje Donna incompleto.');
   const suggestions=m.suggestions??[];
   if(!Array.isArray(suggestions)||suggestions.length>12||suggestions.some(s=>!member(typeof s==='string'?s:s?.text,500)||
      typeof s==='object'&&(s.categoryId!=null&&!validCategory(s.categoryId)||s.taskId!=null&&!member(s.taskId,200))))
    throw Error('Sugerencias Donna no válidas.');
   if(m.challengeProposalId!==undefined&&!cutData.validId(m.challengeProposalId))throw Error('Vínculo Discovery inválido.');
   const clean={id:m.id,mode:m.mode,slot:m.slot,day:m.day,createdAt:m.createdAt,sourcePublishedAt:m.sourcePublishedAt,title:m.title?.trim()||null,body:m.body,
    suggestions:suggestions.map(s=>typeof s==='string'?{text:s}:{text:s.text,categoryId:s.categoryId??null,taskId:s.taskId??null})};
   if(m.challengeProposalId)clean.challengeProposalId=m.challengeProposalId;
   if(m.sections!==undefined)clean.sections=donnaFeedback.parseSections(m.sections);
   if(!byId.has(m.id)||Date.parse(m.createdAt)>=Date.parse(byId.get(m.id).createdAt))byId.set(m.id,clean);
  }
  return sorted([...byId.values()]);
 }
 const sorted=items=>items.sort((a,b)=>Date.parse(a.createdAt)-Date.parse(b.createdAt)||a.id.localeCompare(b.id));
 const empty=()=>({key:'donna:inbox',kind:'donnaInbox',messages:[],discarded:[],pending:[]});
 function merge(current=empty(),restored=empty()){
  const discarded=new Map([...restored.discarded,...current.discarded].map(item=>[item.id,item]));
  const items=new Map();
  for(const item of [...restored.messages,...current.messages]){
   if(!discarded.has(item.id))items.set(item.id,{...item,read:item.read||Boolean(items.get(item.id)?.read)});
  }
  return {...empty(),messages:sorted([...items.values()]),discarded:[...discarded.values()],
   pending:[...new Set([...current.pending,...restored.pending])]};
 }
 function receipts(inbox,day=today()){
  const yesterday=shift(day,-1);
  return [...new Set([...inbox.pending,...[...inbox.messages,...inbox.discarded]
   .filter(m=>m.day>=yesterday&&m.day<=day).map(m=>m.id)])].sort();
 }
 function validateInbox(row){
  const only=(o,fields)=>o&&Object.keys(o).length===fields.length&&fields.every(k=>Object.hasOwn(o,k));
  if(!only(row,Object.keys(empty()))||row.key!==empty().key||row.kind!==empty().kind||
    ![row.messages,row.discarded,row.pending].every(Array.isArray))throw Error('Buzón local inválido.');
  const known=new Set();
  for(const item of row.messages){
   if(!only(item,['id','mode','slot','day','createdAt','sourcePublishedAt','title','body','suggestions','read',...(item?.challengeProposalId?['challengeProposalId']:[]),...(item?.sections!==undefined?['sections']:[])])||
     typeof item.read!=='boolean'||known.has(item.id))throw Error('Mensaje local inválido.');
   messages({schema:output,messages:[item]});known.add(item.id);
  }
  for(const item of row.discarded){
   if(!only(item,['id','day'])||!member(item.id,128)||!validDay(item.day)||known.has(item.id))throw Error('ID descartado inválido.');
   known.add(item.id);
  }
  if(new Set(row.pending).size!==row.pending.length||row.pending.some(id=>!known.has(id)))throw Error('Recibo Donna inválido.');
 }
 function project(rows,options={},publishedAt=new Date().toISOString()){
  const day=today(),start=shift(day,-13),catalog=scoreEngine.catalog(),timeline=scoreEngine.timeline(rows,day);
  const history=new Set(timeline.days),total=new Map();let running=0;
  for(const date of [...new Set([...history,...Array.from({length:14},(_,i)=>shift(start,i))])].sort()){
   running=dailyEngine.add(running,timeline.result(date).momentum);if(date>=start)total.set(date,running);
  }
  const task=t=>({id:t.id,name:options.names?authorizedText(t.name):undefined,order:t.order,done:t.done,categoryId:t.categoryId??null,
   rewards:t.rewards?.map(reward)??[],branchId:t.branchId??undefined,scope:t.scope,completedDay:t.completedDay??null});
  const reward=r=>({id:r.id,categoryId:r.categoryId,points:r.points,penalty:r.penalty,normal:r.normal,gold:r.gold});
  const named=r=>({id:r.id,name:options.names?authorizedText(r.name):undefined,order:r.order,categoryId:r.categoryId});
  const definitions=(context,key)=>list(context,key);
  const strategic=list(rows,'cutTask').filter(t=>!t.deleted&&t.scope==='strategic');
  const categories=catalog.categories.map(c=>{
   const model=characterEvolution.progress(rows,c.id,timeline);
   const nodes=developmentData.nodes(rows,c.id);
   const branches=developmentData.branches(rows,c.id).map(branch=>{
    const refs=nodes.filter(node=>node.branchId===branch.id),done=refs.filter(node=>{
     const source=developmentData.refOrigin(rows,node);
     return node.type==='task'?source?.done===true&&!source.deleted:node.type==='win'&&developmentData.winValid(rows,source);
    }).length;
    return {id:branch.id,name:options.names?authorizedText(branch.name):undefined,done,total:refs.length};
   });
   return {id:c.id,name:c.name,realm:c.realm,categoryScore:model.totals.score,totalNormalGems:model.totals.normal,
    totalGoldenGems:model.totals.gold,level:model.level,nextRequirements:model.requirements.map(r=>({kind:r.kind,id:r.id,value:r.value,
     current:r.current,scope:r.scope,done:r.done})),strategicTasks:strategic.filter(t=>t.categoryId===c.id).map(task),
    branches:branches.length?branches:undefined};
  });
  const configuration={
   blocks:definitions(rows,'cutBlock').map(r=>({...named(r),recurrence:r.recurrence,weekdays:r.weekdays,date:r.date,
    conditions:r.conditions.map(c=>({id:c.id,label:options.names?authorizedText(c.label):undefined}))})),
   actions:definitions(rows,'cutAction').map(r=>({...named(r),blockId:r.blockId,trackerId:r.trackerId??null,required:r.required})),
   trackers:definitions(rows,'cutTracker').map(r=>({...named(r),nature:r.nature,mode:r.mode,unit:r.unit??null,step:r.step})),
   objectives:dailyPlan.slots.map(([id,name])=>({id,name})),
   categories:definitions(rows,'cutCategory').map(r=>({id:r.id,threshold:r.threshold})),
   rules:definitions(rows,'cutRule').map(r=>({...reward(r),sourceType:r.sourceType,sourceId:r.sourceId,
    condition:r.condition,operator:r.operator,target:r.target,timing:r.timing,cap:r.cap,active:r.active,
    frequency:r.frequency,recurrence:r.recurrence,weekdays:r.weekdays,date:r.date}))
  };
  const days=Array.from({length:14},(_,i)=>{
   const date=shift(start,i),result=timeline.result(date),context=scoreHistory.forDay(rows,date),seen=new Set();
   const actual=rows.filter(r=>r.day===date),objectives=dailyPlan.slots.map(([role])=>{
    const entry=dailyPlan.recordFor(context,role,date);
    return {role,done:entry?.completed??null,text:options.objectives?authorizedText(entry?.text):undefined,
     nextStep:options.objectives?authorizedText(entry?.nextStep):undefined,at:entry?.completedAt??null,
     rewards:dailyPlan.rewardsFor(entry)||scoreEngine.defaultRewards(role,date,context)};
   });
   const blocks=routineEngine.projectDay(rows,date).filter(b=>b.state!=='pending'||b.actions.some(a=>a.recorded)||fact(rows,'cutBlockDay',b.id,date));
   const actions=blocks.flatMap(b=>b.actions.filter(a=>a.recorded).map(a=>({id:a.id,blockId:b.id,trackerId:a.trackerId??null,
    ...(!a.trackerId?{value:a.value,at:fact(rows,'cutActionDay',a.id,date)?.at??null}:{})})));
   const trackers=definitions(context,'cutTracker').filter(t=>!['food','expense'].includes(t.mode)).flatMap(t=>{
    const v=values(context,t,date);
    return v.recorded?[{id:t.id,value:t.mode==='description'?null:v.value??v.legacyValue??null,
     at:v.record?.at??null,confirmed:v.record?.confirmed,events:v.events.filter(e=>!e.voidedAt).map(e=>({id:e.id,amount:cutData.eventAmount(e),time:e.time??null}))}]:[];
   });
   const origins=result.rewards.filter(o=>{if(seen.has(o.id))return false;seen.add(o.id);return true;}).map(o=>({
    id:o.id,categoryId:o.categoryId,sourceKind:o.sourceKind,sourceId:o.sourceId,ruleId:o.ruleId,score:o.score,gem:o.gem,
    at:o.gem==='gold'?scoreEngine.goldTime(rows,o)?.at??null:o.at??null
   }));
   const health=options.health?{
    steps:healthData.values(healthData.rowAt(rows,'steps',date)).value??null,
    sleepMinutes:rows.find(r=>r.key==='sleepNight:'+date)?.minutes??null,
    rest:healthData.values(healthData.rowAt(rows,'heart',date)).rest??null,
    stress:healthData.values(healthData.rowAt(rows,'stress',date)).value??null
   }:undefined;
   const logs=options.logs?{meals:values(context,cutData.find(context,'cutTracker','food-log'),date).activeEvents?.length??null,
    expenses:values(context,cutData.find(context,'cutTracker','expenses'),date).value??null}:undefined;
   return {day:date,status:result.status,recorded:actual.some(r=>['cutTrackerDay','cutActionDay','cutBlockDay','cutEvent','cutManualGold','categoryWin','cutTaskDay'].includes(r.kind)||r.kind==='challenge'&&r.completedAt)||
    objectives.some(o=>o.done!==null||Boolean(dailyPlan.recordFor(context,o.role,date)?.text.trim()))||scoreEngine.taskRows(context,date).some(t=>t.done),
    global:{momentum:result.momentum,resistance:result.resistance,net:result.dailyScore,pending:result.pending,total:total.get(date)},
    normalGems:result.normalGems,goldenGems:result.goldenGems,
    categories:Object.fromEntries(Object.entries(result.categories).filter(([,r])=>r.origins.length)
     .map(([id,r])=>[id,{momentum:r.momentum,resistance:r.resistance,net:r.net,normal:r.normal,gold:r.gold}])),
    objectives,blocks:blocks.map(b=>({id:b.id,state:b.state,automatic:b.automatic,conditions:fact(rows,'cutBlockDay',b.id,date)?.conditions??{},at:fact(rows,'cutBlockDay',b.id,date)?.at??null})),
    actions:actions.filter(a=>a.blockId!=='DA'),dailyActions:actions.filter(a=>a.blockId==='DA'),
    tasks:scoreEngine.taskRows(context,date).map(task),trackers,origins,
    wins:actual.filter(r=>r.kind==='categoryWin'&&developmentData.winValid(rows,r)).map(w=>({id:w.id,categoryId:w.categoryId,
     title:options.names?authorizedText(w.title||w.text):undefined,time:w.time??null})),health,logs};
  });
  const reserves=kind=>list(rows,'cutTask').filter(t=>!t.deleted&&!t.done&&t.reserve?.kind===kind).map(t=>({...task(t),day:t.reserve.day??null}));
  return {schema:input,mode:'live',enabled:true,publishedAt,timezone:zone,today:day,categories,configuration,days,
   due:reserves('due'),future:reserves('future')};
 }
 return {project,messages,output,empty,merge,receipts,validateInbox,sorted};
})();
